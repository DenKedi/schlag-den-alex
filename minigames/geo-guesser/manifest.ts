import type { MinigameManifest } from "@sda/shared";
export default {
  id: "geo-guesser",
  title: "Wo ist das?",
  description: "Eine eigene Geo-Challenge mit vorher festgelegten Street-View-Orten.",
  kind: "digital", status: "planned",
  supportedMatchups: ["alex-vs-one", "alex-vs-many", "audience-vs-alex"],
  defaultRules: { secondsPerLocation: 60 }, contentSchemaVersion: 1,
} satisfies MinigameManifest;
