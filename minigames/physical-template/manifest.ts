import type { MinigameManifest } from "@sda/shared";
export default {
  id: "physical-template",
  title: "Vorlage: Physisches Spiel",
  description: "Kopiervorlage für Regeln, Timer, Teilnehmende und manuelle Game-Master-Wertung.",
  kind: "physical", status: "planned",
  supportedMatchups: ["alex-vs-one", "alex-vs-many", "audience-vs-alex"],
  defaultRules: { durationSeconds: 120 }, contentSchemaVersion: 1,
} satisfies MinigameManifest;
