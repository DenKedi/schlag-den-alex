import { z } from "zod";

export const MinigameKindSchema = z.enum(["digital", "physical", "hybrid"]);
export const MinigameStatusSchema = z.enum(["planned", "playable"]);
export const MatchupSchema = z.enum(["alex-vs-one", "alex-vs-many", "audience-vs-alex"]);

export const MinigameManifestSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(1),
  description: z.string().min(1),
  kind: MinigameKindSchema,
  status: MinigameStatusSchema,
  supportedMatchups: z.array(MatchupSchema).min(1),
  defaultRules: z.record(z.unknown()).default({}),
  contentSchemaVersion: z.number().int().positive(),
});

export type MinigameManifest = z.infer<typeof MinigameManifestSchema>;
export type MinigameRole = "display" | "player" | "gamemaster";
export type MinigameState = Record<string, unknown>;
export type MinigameAction = { type: string; payload?: unknown };

export interface MinigameModule {
  createInitialState(): MinigameState;
  validateAction(action: MinigameAction): boolean;
  reduce(state: MinigameState, action: MinigameAction): MinigameState;
  projectState(state: MinigameState, role: MinigameRole): unknown;
}

export interface RegisteredMinigame {
  manifest: MinigameManifest;
  module: MinigameModule;
}
