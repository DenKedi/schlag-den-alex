import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { describe, expect, it } from "vitest";
import { MongoSessionRepository } from "../src/repository.js";

const uri = process.env.MONGODB_TEST_URI;
const maybeDescribe = uri ? describe : describe.skip;

maybeDescribe("MongoSessionRepository", () => {
  it("persists a session without participant identity data", async () => {
    const databaseName = "sda_test_" + randomUUID().replaceAll("-", "");
    const repository = await MongoSessionRepository.connect(uri!, databaseName);
    const now = new Date().toISOString();
    const record = {
      id: randomUUID(), showKey: "main" as const, title: "Test", phase: "lobby" as const,
      plan: [{ id: randomUUID(), position: 1, kind: "minigame" as const, title: "Der Buzzer", minigameId: "buzzer", sequenceType: null, points: 1, winner: null }],
      currentSlotIndex: 0, scores: { alex: 0, audience: 0 }, overallWinner: null,
      createdAt: now, updatedAt: now,
    };
    await repository.save(record);
    expect(await repository.findCurrent()).toEqual(record);
    await repository.close();
    const cleanup = new MongoClient(uri!);
    await cleanup.connect();
    await cleanup.db(databaseName).dropDatabase();
    await cleanup.close();
  });
});
