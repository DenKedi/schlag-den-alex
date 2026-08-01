import { z } from "zod";
import type { ClientRole, SessionSnapshot, Side } from "./session.js";
import type { MinigameAction } from "./minigames.js";

export const LoginRequestSchema = z.object({ password: z.string().min(1).max(128) });
export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export interface LoginResponse { token: string; expiresInSeconds: number }

export const JoinShowPayloadSchema = z.object({
  role: z.enum(["display", "player", "gamemaster"]),
  deviceToken: z.string().min(8).max(128).optional(),
  displayName: z.string().trim().max(32).optional(),
  side: z.enum(["alex", "audience"]).optional(),
  alexInviteToken: z.string().uuid().optional(),
});
export type JoinShowPayload = z.input<typeof JoinShowPayloadSchema>;

export const AlexInviteSchema = z.object({
  token: z.string().uuid(),
  expiresAt: z.string().datetime(),
});
export type AlexInvite = z.infer<typeof AlexInviteSchema>;

export const GamemasterCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SELECT_GAME"), slotIndex: z.number().int().nonnegative(), minigameId: z.string() }),
  z.object({ type: z.literal("ADD_MINIGAME"), afterIndex: z.number().int().min(-1), minigameId: z.string() }),
  z.object({ type: z.literal("ADD_SEQUENCE"), afterIndex: z.number().int().min(-1), title: z.string().trim().min(1).max(80), sequenceType: z.enum(["collage", "intro", "break", "custom"]) }),
  z.object({ type: z.literal("MOVE_ELEMENT"), fromIndex: z.number().int().nonnegative(), toIndex: z.number().int().nonnegative() }),
  z.object({ type: z.literal("REMOVE_ELEMENT"), slotIndex: z.number().int().nonnegative() }),
  z.object({ type: z.literal("RESET_SHOW") }),
  z.object({ type: z.literal("START_GAME") }), z.object({ type: z.literal("PAUSE_GAME") }),
  z.object({ type: z.literal("COMPLETE_SEQUENCE") }),
  z.object({ type: z.literal("RESET_BUZZER") }),
  z.object({ type: z.literal("AWARD_WINNER"), winner: z.enum(["alex", "audience"]) }),
  z.object({ type: z.literal("REMOVE_PARTICIPANT"), participantId: z.string() }),
  z.object({ type: z.literal("NEXT_GAME") }),
  z.object({ type: z.literal("END_SESSION"), winner: z.enum(["alex", "audience"]).optional() }),
]);
export type GamemasterCommand = z.infer<typeof GamemasterCommandSchema>;
export interface ProtocolError {
  code: "BAD_REQUEST" | "UNAUTHORIZED" | "ROOM_NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "INTERNAL_ERROR";
  message: string;
}
export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: ProtocolError };
export interface ClientToServerEvents {
  "show:join": (payload: JoinShowPayload, ack: (result: Ack<SessionSnapshot>) => void) => void;
  "player:set-name": (payload: { displayName: string }, ack: (result: Ack<SessionSnapshot>) => void) => void;
  "buzzer:press": (ack: (result: Ack<SessionSnapshot>) => void) => void;
  "alex:invite:create": (ack: (result: Ack<AlexInvite>) => void) => void;
  "gamemaster:command": (command: unknown, ack: (result: Ack<SessionSnapshot>) => void) => void;
  "minigame:action": (payload: { action: MinigameAction }, ack: (result: Ack<unknown>) => void) => void;
}
export interface ServerToClientEvents {
  "session:snapshot": (snapshot: SessionSnapshot) => void;
  "presence:update": (snapshot: SessionSnapshot) => void;
  "buzzer:locked": (snapshot: SessionSnapshot) => void;
  "protocol:error": (error: ProtocolError) => void;
}
export interface SocketData {
  role?: ClientRole | undefined;
  showJoined?: boolean | undefined;
  participantId?: string | undefined;
  isGamemaster: boolean;
  side?: Side | undefined;
}
