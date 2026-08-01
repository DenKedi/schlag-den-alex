import { computed, ref, shallowRef } from "vue";
import { defineStore } from "pinia";
import { io, type Socket } from "socket.io-client";
import type {
  Ack, AlexInvite, ClientToServerEvents, GamemasterCommand, JoinShowPayload,
  LoginResponse, ServerToClientEvents, SessionSnapshot,
} from "@sda/shared";

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000").replace(/\/$/, "");

const participantToken = () => {
  const existing = sessionStorage.getItem("sda-device-token");
  if (existing) return existing;
  const created = crypto.randomUUID();
  sessionStorage.setItem("sda-device-token", created);
  return created;
};

export const useGameStore = defineStore("game", () => {
  const socket = shallowRef<GameSocket | null>(null);
  const snapshot = ref<SessionSnapshot | null>(null);
  const connected = ref(false);
  const error = ref("");
  const busy = ref(false);
  let authToken: string | undefined;
  let lastJoin: JoinShowPayload | undefined;

  const currentSlot = computed(() => {
    if (!snapshot.value) return null;
    return snapshot.value.session.plan[snapshot.value.session.currentSlotIndex] ?? null;
  });

  const applySnapshot = (next: SessionSnapshot) => {
    snapshot.value = next;
    error.value = "";
  };

  const connect = (token?: string) => {
    if (socket.value && authToken === token) return socket.value;
    socket.value?.disconnect();
    authToken = token;
    const nextSocket: GameSocket = io(API_URL, {
      auth: token ? { token } : {},
      transports: ["websocket", "polling"],
      reconnection: true,
    });
    nextSocket.on("connect", () => {
      connected.value = true;
      if (lastJoin) {
        nextSocket.emit("show:join", lastJoin, (result) => {
          if (result.ok) applySnapshot(result.data);
          else error.value = result.error.message;
        });
      }
    });
    nextSocket.on("disconnect", (reason) => {
      connected.value = false;
      if (reason === "io server disconnect") error.value = "Verbindung wurde vom Game Master beendet.";
    });
    nextSocket.on("connect_error", () => {
      error.value = "Der Spielserver ist gerade nicht erreichbar.";
    });
    nextSocket.on("session:snapshot", applySnapshot);
    nextSocket.on("presence:update", applySnapshot);
    nextSocket.on("buzzer:locked", applySnapshot);
    nextSocket.on("protocol:error", (protocolError) => { error.value = protocolError.message; });
    socket.value = nextSocket;
    return nextSocket;
  };

  const emitWithAck = <T>(emitter: (ack: (result: Ack<T>) => void) => void) =>
    new Promise<T>((resolve, reject) => {
      busy.value = true;
      error.value = "";
      emitter((result) => {
        busy.value = false;
        if (result.ok) {
          if (typeof result.data === "object" && result.data && "session" in result.data) {
            applySnapshot(result.data as unknown as SessionSnapshot);
          }
          resolve(result.data);
        } else {
          error.value = result.error.message;
          reject(new Error(result.error.message));
        }
      });
    });

  const login = async (password: string) => {
    busy.value = true;
    error.value = "";
    try {
      const response = await fetch(API_URL + "/api/gamemaster/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) throw new Error("Passwort nicht akzeptiert.");
      const data = await response.json() as LoginResponse;
      sessionStorage.setItem("sda-gamemaster-token", data.token);
      connect(data.token);
      return data.token;
    } catch (caught) {
      error.value = caught instanceof Error ? caught.message : "Anmeldung fehlgeschlagen.";
      throw caught;
    } finally {
      busy.value = false;
    }
  };

  const restoreGamemaster = () => {
    const token = sessionStorage.getItem("sda-gamemaster-token") || undefined;
    if (token) connect(token);
    return token;
  };

  const joinShow = async (payload: JoinShowPayload) => {
    const withDevice = payload.role === "player"
      ? { ...payload, deviceToken: payload.deviceToken || participantToken() }
      : payload;
    lastJoin = withDevice;
    const activeSocket = connect(payload.role === "gamemaster"
      ? sessionStorage.getItem("sda-gamemaster-token") || undefined
      : undefined);
    return emitWithAck<SessionSnapshot>((ack) => activeSocket.emit("show:join", withDevice, ack));
  };

  const gamemasterCommand = async (command: GamemasterCommand) => {
    const activeSocket = connect(sessionStorage.getItem("sda-gamemaster-token") || undefined);
    return emitWithAck<SessionSnapshot>((ack) => activeSocket.emit("gamemaster:command", command, ack));
  };

  const pressBuzzer = () => {
    if (!socket.value) return Promise.reject(new Error("Nicht verbunden."));
    return emitWithAck<SessionSnapshot>((ack) => socket.value!.emit("buzzer:press", ack));
  };

  const createAlexInvite = () => {
    if (!socket.value) return Promise.reject(new Error("Nicht verbunden."));
    return emitWithAck<AlexInvite>((ack) => socket.value!.emit("alex:invite:create", ack));
  };

  const setName = (displayName: string) => {
    if (!socket.value) return Promise.reject(new Error("Nicht verbunden."));
    return emitWithAck<SessionSnapshot>((ack) => socket.value!.emit("player:set-name", { displayName }, ack));
  };

  const leave = () => {
    socket.value?.disconnect();
    socket.value = null;
    snapshot.value = null;
    lastJoin = undefined;
    connected.value = false;
  };

  return {
    snapshot, connected, error, busy, currentSlot,
    connect, login, restoreGamemaster, joinShow, gamemasterCommand,
    pressBuzzer, createAlexInvite, setName, leave,
  };
});
