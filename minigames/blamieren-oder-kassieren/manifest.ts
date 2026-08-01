import type { MinigameManifest } from "@sda/shared";
export default {
  id: "blamieren-oder-kassieren",
  title: "Blamieren oder Kassieren",
  description: "Schnelle Wissensfragen mit Buzzer und klarer Auflösung auf dem großen Bildschirm.",
  kind: "digital", status: "planned",
  supportedMatchups: ["alex-vs-one", "alex-vs-many"],
  defaultRules: { secondsPerQuestion: 20 }, contentSchemaVersion: 1,
} satisfies MinigameManifest;
