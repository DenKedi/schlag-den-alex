import type { MinigameManifest } from "@sda/shared";
export default {
  id: "wer-weiss-mehr",
  title: "Wer weiß mehr?",
  description: "Alex und die Gäste sammeln abwechselnd richtige Antworten aus einer Kategorie.",
  kind: "hybrid", status: "planned",
  supportedMatchups: ["alex-vs-one", "alex-vs-many"],
  defaultRules: { mistakesAllowed: 1 }, contentSchemaVersion: 1,
} satisfies MinigameManifest;
