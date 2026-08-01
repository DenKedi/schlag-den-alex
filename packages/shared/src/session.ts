import { z } from "zod";

export const GamePhaseSchema = z.enum(["lobby", "playing", "paused", "between_games", "finished"]);
export const SideSchema = z.enum(["alex", "audience"]);
export const ClientRoleSchema = z.enum(["display", "player", "gamemaster"]);
export const GameSlotSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int().positive(),
  kind: z.enum(["minigame", "sequence"]),
  title: z.string().trim().min(1).max(80),
  minigameId: z.string().nullable(),
  sequenceType: z.enum(["collage", "intro", "break", "custom"]).nullable(),
  points: z.number().int().nonnegative(),
  winner: SideSchema.nullable(),
});
export const ScoreboardSchema = z.object({ alex: z.number().int().nonnegative(), audience: z.number().int().nonnegative() });
export const PersistedGameSessionSchema = z.object({
  id: z.string().uuid(), showKey: z.literal("main"), title: z.string(), phase: GamePhaseSchema,
  plan: z.array(GameSlotSchema), currentSlotIndex: z.number().int().nonnegative(), scores: ScoreboardSchema,
  overallWinner: SideSchema.nullable(), createdAt: z.string().datetime(), updatedAt: z.string().datetime(),
});
export const ParticipantPresenceSchema = z.object({
  participantId: z.string(), socketId: z.string(), side: SideSchema,
  displayName: z.string().max(32).optional(), joinedAt: z.string().datetime(),
});
export const BuzzerStateSchema = z.object({
  open: z.boolean(),
  winner: z.object({
    participantId: z.string(), side: SideSchema, displayName: z.string(), pressedAt: z.string().datetime(),
  }).nullable(),
});
export const SessionSnapshotSchema = z.object({
  session: PersistedGameSessionSchema, participants: z.array(ParticipantPresenceSchema), buzzer: BuzzerStateSchema,
});
export type GamePhase = z.infer<typeof GamePhaseSchema>;
export type Side = z.infer<typeof SideSchema>;
export type ClientRole = z.infer<typeof ClientRoleSchema>;
export type GameSlot = z.infer<typeof GameSlotSchema>;
export type Scoreboard = z.infer<typeof ScoreboardSchema>;
export type PersistedGameSession = z.infer<typeof PersistedGameSessionSchema>;
export type ParticipantPresence = z.infer<typeof ParticipantPresenceSchema>;
export type BuzzerState = z.infer<typeof BuzzerStateSchema>;
export type SessionSnapshot = z.infer<typeof SessionSnapshotSchema>;
