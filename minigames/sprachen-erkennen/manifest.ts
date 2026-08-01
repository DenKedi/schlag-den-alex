import type { MinigameManifest } from "@sda/shared";
export default {
  id: "sprachen-erkennen",
  title: "Sprachen erkennen",
  description: "Audioausschnitte hören und die gesprochene Sprache möglichst schnell erkennen.",
  kind: "digital", status: "planned",
  supportedMatchups: ["alex-vs-one", "alex-vs-many", "audience-vs-alex"],
  defaultRules: { secondsPerClip: 20 }, contentSchemaVersion: 1,
} satisfies MinigameManifest;
