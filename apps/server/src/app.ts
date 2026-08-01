import { createServer } from "node:http";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { Server } from "socket.io";
import {
  GamemasterCommandSchema, JoinShowPayloadSchema, LoginRequestSchema,
  type Ack, type ClientToServerEvents, type ServerToClientEvents, type SessionSnapshot, type SocketData,
} from "@sda/shared";
import { GamemasterAuth } from "./auth.js";
import { asProtocolError } from "./errors.js";
import { GameManager } from "./gameManager.js";
import { minigames } from "./generated/minigames.js";
import type { SessionRepository } from "./repository.js";

export interface AppOptions {
  clientOrigins: string[];
  gamemasterPassword: string;
  tokenSecret: string;
  repository: SessionRepository;
}

export const createApplication = (options: AppOptions) => {
  const app = express();
  const httpServer = createServer(app);
  const auth = new GamemasterAuth(options.gamemasterPassword, options.tokenSecret);
  const manager = new GameManager(options.repository, minigames);
  const showChannel = "main-show";
  const originAllowed = (origin: string | undefined) => !origin || options.clientOrigins.includes(origin);

  app.set("trust proxy", 1);
  app.use(cors({
    origin(origin, callback) {
      callback(originAllowed(origin) ? null : new Error("Origin not allowed"), originAllowed(origin));
    },
  }));
  app.use(express.json({ limit: "16kb" }));
  app.get("/api/health", (_request, response) => {
    response.json({ ok: true, service: "schlag-den-alex", time: new Date().toISOString() });
  });
  app.post(
    "/api/gamemaster/login",
    rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: true, legacyHeaders: false }),
    (request, response) => {
      const parsed = LoginRequestSchema.safeParse(request.body);
      if (!parsed.success) return response.status(400).json({ error: "Passwort fehlt." });
      if (!auth.verifyPassword(parsed.data.password)) return response.status(401).json({ error: "Falsches Passwort." });
      return response.json(auth.issueToken());
    },
  );

  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
    cors: { origin: options.clientOrigins, methods: ["GET", "POST"] },
    transports: ["websocket", "polling"],
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });

  const broadcast = (
    snapshot: SessionSnapshot,
    event: "session:snapshot" | "presence:update" | "buzzer:locked" = "session:snapshot",
  ) => io.to(showChannel).emit(event, snapshot);
  const errorAck = <T>(error: unknown): Ack<T> => ({ ok: false, error: asProtocolError(error) });

  io.on("connection", (socket) => {
    const token = typeof socket.handshake.auth.token === "string" ? socket.handshake.auth.token : undefined;
    socket.data.isGamemaster = auth.verifyToken(token);

    socket.on("show:join", async (payload, ack) => {
      try {
        const parsed = JoinShowPayloadSchema.parse(payload);
        if (parsed.role === "gamemaster" && !socket.data.isGamemaster) {
          return ack({ ok: false, error: { code: "UNAUTHORIZED", message: "Game-Master-Anmeldung erforderlich." } });
        }
        const result = await manager.join(socket.id, parsed);
        socket.data.role = parsed.role;
        socket.data.showJoined = true;
        socket.data.participantId = parsed.deviceToken;
        socket.data.side = parsed.side;
        await socket.join(showChannel);
        ack({ ok: true, data: result.snapshot });
        broadcast(result.snapshot, "presence:update");
        if (result.disconnectSocketId) io.sockets.sockets.get(result.disconnectSocketId)?.disconnect(true);
      } catch (error) { ack(errorAck(error)); }
    });

    socket.on("alex:invite:create", async (ack) => {
      try {
        if (!socket.data.isGamemaster) {
          return ack({ ok: false, error: { code: "UNAUTHORIZED", message: "Game-Master-Anmeldung erforderlich." } });
        }
        if (!socket.data.showJoined) return ack({ ok: false, error: { code: "BAD_REQUEST", message: "Zuerst mit der Show verbinden." } });
        ack({ ok: true, data: await manager.createAlexInvite() });
      } catch (error) { ack(errorAck(error)); }
    });

    socket.on("player:set-name", async ({ displayName }, ack) => {
      try {
        if (!socket.data.showJoined) throw new Error("Socket is not connected to the show.");
        const snapshot = await manager.setName(socket.id, displayName);
        ack({ ok: true, data: snapshot });
        broadcast(snapshot, "presence:update");
      } catch (error) { ack(errorAck(error)); }
    });

    socket.on("buzzer:press", async (ack) => {
      try {
        if (!socket.data.showJoined) throw new Error("Socket is not connected to the show.");
        const snapshot = await manager.pressBuzzer(socket.id);
        ack({ ok: true, data: snapshot });
        broadcast(snapshot, "buzzer:locked");
      } catch (error) { ack(errorAck(error)); }
    });

    socket.on("gamemaster:command", async (payload, ack) => {
      try {
        if (!socket.data.isGamemaster) {
          return ack({ ok: false, error: { code: "UNAUTHORIZED", message: "Game-Master-Anmeldung erforderlich." } });
        }
        if (!socket.data.showJoined) return ack({ ok: false, error: { code: "BAD_REQUEST", message: "Zuerst mit der Show verbinden." } });
        const result = await manager.command(GamemasterCommandSchema.parse(payload));
        ack({ ok: true, data: result.snapshot });
        broadcast(result.snapshot);
        if (result.disconnectSocketId) io.sockets.sockets.get(result.disconnectSocketId)?.disconnect(true);
      } catch (error) { ack(errorAck(error)); }
    });

    socket.on("minigame:action", (_payload, ack) => {
      ack({ ok: false, error: { code: "CONFLICT", message: "Dieses Minigame verarbeitet noch keine eigenen Aktionen." } });
    });

    socket.on("disconnect", () => {
      const snapshot = manager.disconnect(socket.id);
      if (snapshot) broadcast(snapshot, "presence:update");
    });
  });

  return { app, httpServer, io, manager };
};
