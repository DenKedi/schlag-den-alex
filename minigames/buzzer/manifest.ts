import type { MinigameManifest } from "@sda/shared";

export default {
  id: "buzzer",
  title: "Der Buzzer",
  description: "Wer reagiert zuerst? Der Server verriegelt den Buzzer nach dem ersten gültigen Signal.",
  kind: "digital",
  status: "playable",
  supportedMatchups: ["alex-vs-one", "alex-vs-many", "audience-vs-alex"],
  defaultRules: { attempts: 1 },
  contentSchemaVersion: 1,
} satisfies MinigameManifest;
