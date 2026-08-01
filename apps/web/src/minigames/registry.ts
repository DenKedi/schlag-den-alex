import type { Component } from "vue";
import type { MinigameManifest } from "@sda/shared";

interface ManifestModule { default: MinigameManifest }
interface WebModule { default: { display?: Component; player?: Component; gamemaster?: Component } }

const manifestModules = import.meta.glob<ManifestModule>(
  "../../../../minigames/*/manifest.ts",
  { eager: true },
);
const webModules = import.meta.glob<WebModule>("../../../../minigames/*/web/index.ts");
const idFromPath = (path: string) => path.match(/minigames\/([^/]+)\//)?.[1] ?? "";

export const minigameCatalog = Object.entries(manifestModules)
  .map(([path, module]) => ({ ...module.default, id: idFromPath(path) }))
  .sort((left, right) => left.title.localeCompare(right.title, "de"));

export const loadMinigameView = async (
  minigameId: string,
  role: "display" | "player" | "gamemaster",
): Promise<Component | null> => {
  const entry = Object.entries(webModules).find(([path]) => idFromPath(path) === minigameId);
  if (!entry) return null;
  const loaded = await entry[1]();
  return loaded.default[role] ?? null;
};
