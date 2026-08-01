import { randomUUID } from "node:crypto";
import type {
  AlexInvite, BuzzerState, GamemasterCommand, ParticipantPresence, PersistedGameSession,
  RegisteredMinigame, SessionSnapshot, Side,
} from "@sda/shared";
import { fail } from "./errors.js";
import type { SessionRepository } from "./repository.js";
import { awardSlot, createPlan, normalizePlan, overallWinner } from "./scoring.js";

interface RuntimeSession {
  record: PersistedGameSession;
  participants: Map<string, ParticipantPresence>;
  blockedTokens: Set<string>;
  buzzer: BuzzerState;
  alexDeviceToken?: string;
  alexInvite?: AlexInvite;
}

export interface CommandResult {
  snapshot: SessionSnapshot;
  disconnectSocketId?: string;
}

export class GameManager {
  private runtime?: RuntimeSession;
  private readonly playableIds: string[];
  private readonly playableGames: Array<{ id: string; title: string }>;

  constructor(
    private readonly repository: SessionRepository,
    games: RegisteredMinigame[],
  ) {
    this.playableGames = games
      .filter(({ manifest }) => manifest.status === "playable")
      .map(({ manifest }) => ({ id: manifest.id, title: manifest.title }));
    this.playableIds = this.playableGames.map(({ id }) => id);
    if (!this.playableIds.length) throw new Error("At least one playable minigame is required.");
  }

  async getSnapshot(): Promise<SessionSnapshot> {
    return this.snapshot(await this.getRuntime());
  }

  async join(
    socketId: string,
    options: {
      role: "display" | "player" | "gamemaster";
      deviceToken?: string | undefined;
      displayName?: string | undefined;
      side?: Side | undefined;
      alexInviteToken?: string | undefined;
    },
  ): Promise<CommandResult> {
    const runtime = await this.getRuntime();
    let disconnectSocketId: string | undefined;

    if (options.role === "player") {
      if (!options.deviceToken || !options.side) return fail("BAD_REQUEST", "Gerät und Spielseite fehlen.");
      const deviceToken = options.deviceToken;
      const side = options.side;
      if (runtime.blockedTokens.has(deviceToken)) fail("FORBIDDEN", "Dieses Gerät wurde für das aktuelle Spiel entfernt.");

      if (side === "alex") {
        const reconnectingDesignatedDevice = runtime.alexDeviceToken === deviceToken;
        if (!reconnectingDesignatedDevice) {
          const invite = runtime.alexInvite;
          if (!invite || invite.token !== options.alexInviteToken || Date.parse(invite.expiresAt) <= Date.now()) {
            return fail("FORBIDDEN", "Alex kann nur über den aktuellen Game-Master-QR-Code verbunden werden.");
          }
          runtime.alexDeviceToken = deviceToken;
          delete runtime.alexInvite;
        }
      } else if (runtime.alexDeviceToken === deviceToken) {
        return fail("CONFLICT", "Dieses Gerät ist in dieser Show als Alex registriert.");
      }

      for (const [id, participant] of runtime.participants) {
        if (participant.participantId === deviceToken || (side === "alex" && participant.side === "alex")) {
          runtime.participants.delete(id);
          if (participant.socketId !== socketId) disconnectSocketId = participant.socketId;
        }
      }
      runtime.participants.set(socketId, {
        participantId: deviceToken,
        socketId,
        side,
        joinedAt: new Date().toISOString(),
        ...(options.displayName ? { displayName: options.displayName } : {}),
      });
    }

    return { snapshot: this.snapshot(runtime), ...(disconnectSocketId ? { disconnectSocketId } : {}) };
  }

  async createAlexInvite(): Promise<AlexInvite> {
    const runtime = await this.getRuntime();
    const invite: AlexInvite = {
      token: randomUUID(),
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    };
    runtime.alexInvite = invite;
    return invite;
  }

  disconnect(socketId: string): SessionSnapshot | null {
    if (this.runtime?.participants.delete(socketId)) return this.snapshot(this.runtime);
    return null;
  }

  async setName(socketId: string, displayName: string): Promise<SessionSnapshot> {
    const runtime = await this.getRuntime();
    const participant = runtime.participants.get(socketId);
    if (!participant) return fail("FORBIDDEN", "Nur verbundene Spieler können einen Namen setzen.");
    const normalizedName = displayName.trim().slice(0, 32);
    if (normalizedName) participant.displayName = normalizedName;
    else delete participant.displayName;
    return this.snapshot(runtime);
  }

  async pressBuzzer(socketId: string): Promise<SessionSnapshot> {
    const runtime = await this.getRuntime();
    const participant = runtime.participants.get(socketId);
    if (!participant) return fail("FORBIDDEN", "Nur verbundene Spieler dürfen buzzern.");
    if (runtime.record.phase !== "playing" || !runtime.buzzer.open) fail("CONFLICT", "Der Buzzer ist noch nicht freigegeben.");
    runtime.buzzer = {
      open: false,
      winner: {
        participantId: participant.participantId,
        side: participant.side,
        displayName: participant.displayName || (participant.side === "alex" ? "Alex" : "Team Gäste"),
        pressedAt: new Date().toISOString(),
      },
    };
    return this.snapshot(runtime);
  }

  async command(command: GamemasterCommand): Promise<CommandResult> {
    const runtime = await this.getRuntime();
    const record = runtime.record;
    let disconnectSocketId: string | undefined;

    switch (command.type) {
      case "SELECT_GAME": {
        if (!this.playableIds.includes(command.minigameId)) fail("BAD_REQUEST", "Dieses Spiel ist noch nicht spielbar.");
        const slot = record.plan[command.slotIndex];
        if (!slot || slot.kind !== "minigame" || command.slotIndex < record.currentSlotIndex || slot.winner) {
          return fail("CONFLICT", "Dieser Ablaufpunkt kann nicht mehr geändert werden.");
        }
        slot.minigameId = command.minigameId;
        slot.title = this.playableGames.find(({ id }) => id === command.minigameId)?.title ?? command.minigameId;
        break;
      }
      case "ADD_MINIGAME": {
        if (!this.playableIds.includes(command.minigameId)) fail("BAD_REQUEST", "Dieses Spiel ist noch nicht spielbar.");
        if (command.afterIndex < record.currentSlotIndex - 1) fail("CONFLICT", "Abgeschlossene Abläufe bleiben unverändert.");
        const game = this.playableGames.find(({ id }) => id === command.minigameId)!;
        record.plan.splice(command.afterIndex + 1, 0, {
          id: randomUUID(), position: 1, kind: "minigame", title: game.title,
          minigameId: game.id, sequenceType: null, points: 1, winner: null,
        });
        record.plan = normalizePlan(record.plan);
        break;
      }
      case "ADD_SEQUENCE": {
        if (command.afterIndex < record.currentSlotIndex - 1) fail("CONFLICT", "Abgeschlossene Abläufe bleiben unverändert.");
        record.plan.splice(command.afterIndex + 1, 0, {
          id: randomUUID(), position: 1, kind: "sequence", title: command.title,
          minigameId: null, sequenceType: command.sequenceType, points: 0, winner: null,
        });
        record.plan = normalizePlan(record.plan);
        break;
      }
      case "MOVE_ELEMENT": {
        if (command.fromIndex < record.currentSlotIndex || command.toIndex < record.currentSlotIndex) {
          fail("CONFLICT", "Abgeschlossene Abläufe bleiben unverändert.");
        }
        const [moved] = record.plan.splice(command.fromIndex, 1);
        if (!moved || command.toIndex > record.plan.length) return fail("BAD_REQUEST", "Ablaufpunkt wurde nicht gefunden.");
        record.plan.splice(command.toIndex, 0, moved);
        record.plan = normalizePlan(record.plan);
        break;
      }
      case "REMOVE_ELEMENT": {
        const slot = record.plan[command.slotIndex];
        if (!slot || command.slotIndex < record.currentSlotIndex || slot.winner) fail("CONFLICT", "Dieser Ablaufpunkt kann nicht entfernt werden.");
        if (record.plan.length === 1) fail("CONFLICT", "Mindestens ein Ablaufpunkt muss erhalten bleiben.");
        record.plan.splice(command.slotIndex, 1);
        record.plan = normalizePlan(record.plan);
        break;
      }
      case "RESET_SHOW": {
        const now = new Date().toISOString();
        Object.assign(record, {
          id: randomUUID(), showKey: "main", title: "Schlag den Alex", phase: "lobby",
          plan: createPlan(this.playableGames), currentSlotIndex: 0,
          scores: { alex: 0, audience: 0 }, overallWinner: null,
          createdAt: now, updatedAt: now,
        });
        runtime.buzzer = { open: false, winner: null };
        runtime.blockedTokens.clear();
        break;
      }
      case "START_GAME":
        if (record.phase === "finished") fail("CONFLICT", "Die Show ist bereits beendet.");
        record.phase = "playing";
        runtime.buzzer = { open: record.plan[record.currentSlotIndex]?.kind === "minigame", winner: null };
        break;
      case "PAUSE_GAME":
        record.phase = "paused";
        runtime.buzzer.open = false;
        break;
      case "RESET_BUZZER":
        if (record.phase !== "playing") fail("CONFLICT", "Starte zuerst das aktuelle Spiel.");
        if (record.plan[record.currentSlotIndex]?.kind !== "minigame") fail("CONFLICT", "Diese Sequenz besitzt keinen Buzzer.");
        runtime.buzzer = { open: true, winner: null };
        break;
      case "AWARD_WINNER": {
        const slot = record.plan[record.currentSlotIndex];
        if (!slot || slot.kind !== "minigame") return fail("CONFLICT", "Dieser Ablaufpunkt vergibt keine Punkte.");
        const awarded = awardSlot(record.scores, slot, command.winner);
        record.scores = awarded.scores;
        record.plan[record.currentSlotIndex] = awarded.slot;
        record.overallWinner = overallWinner(record.scores, record.plan);
        record.phase = record.overallWinner ? "finished" : "between_games";
        runtime.buzzer.open = false;
        break;
      }
      case "COMPLETE_SEQUENCE": {
        const slot = record.plan[record.currentSlotIndex];
        if (!slot || slot.kind !== "sequence") fail("CONFLICT", "Der aktuelle Ablaufpunkt ist keine Sequenz.");
        record.phase = "between_games";
        runtime.buzzer.open = false;
        break;
      }
      case "REMOVE_PARTICIPANT": {
        const participant = [...runtime.participants.values()].find((item) => item.participantId === command.participantId);
        if (!participant) return fail("BAD_REQUEST", "Teilnehmer wurde nicht gefunden.");
        runtime.blockedTokens.add(participant.participantId);
        runtime.participants.delete(participant.socketId);
        if (participant.side === "alex") {
          delete runtime.alexDeviceToken;
          delete runtime.alexInvite;
        }
        disconnectSocketId = participant.socketId;
        break;
      }
      case "NEXT_GAME":
        if (record.currentSlotIndex + 1 >= record.plan.length) fail("CONFLICT", "Es gibt keinen weiteren Ablaufpunkt.");
        record.currentSlotIndex += 1;
        record.phase = "lobby";
        runtime.buzzer = { open: false, winner: null };
        runtime.blockedTokens.clear();
        break;
      case "END_SESSION":
        record.phase = "finished";
        record.overallWinner = command.winner ?? (record.scores.alex >= record.scores.audience ? "alex" : "audience");
        runtime.buzzer.open = false;
        break;
    }

    record.updatedAt = new Date().toISOString();
    await this.repository.save(record);
    return { snapshot: this.snapshot(runtime), ...(disconnectSocketId ? { disconnectSocketId } : {}) };
  }

  private async getRuntime(): Promise<RuntimeSession> {
    if (this.runtime) return this.runtime;
    const record = await this.repository.findCurrent();
    if (record) {
      this.runtime = this.toRuntime(record);
      return this.runtime;
    }
    const now = new Date().toISOString();
    const fresh: PersistedGameSession = {
      id: randomUUID(), showKey: "main", title: "Schlag den Alex", phase: "lobby",
      plan: createPlan(this.playableGames), currentSlotIndex: 0,
      scores: { alex: 0, audience: 0 }, overallWinner: null,
      createdAt: now, updatedAt: now,
    };
    this.runtime = this.toRuntime(fresh);
    await this.repository.save(fresh);
    return this.runtime;
  }

  private toRuntime(record: PersistedGameSession): RuntimeSession {
    return { record, participants: new Map(), blockedTokens: new Set(), buzzer: { open: false, winner: null } };
  }

  private snapshot(runtime: RuntimeSession): SessionSnapshot {
    return {
      session: structuredClone(runtime.record),
      participants: [...runtime.participants.values()].map((participant) => ({ ...participant })),
      buzzer: structuredClone(runtime.buzzer),
    };
  }
}
