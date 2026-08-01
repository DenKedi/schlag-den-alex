import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { awardSlot, createPlan, normalizePlan, overallWinner, winningThreshold } from "../src/scoring.js";

const games = ["one", "two", "three"].map((id) => ({ id, title: id }));

describe("Raab scoring", () => {
  it("assigns the slot position as point value", () => {
    expect(createPlan(games).map((slot) => slot.points)).toEqual([1, 2, 3]);
  });
  it("requires more than half of all planned points", () => {
    const plan = createPlan(games);
    expect(winningThreshold(plan)).toBe(4);
    expect(overallWinner({ alex: 3, audience: 3 }, plan)).toBeNull();
    expect(overallWinner({ alex: 4, audience: 2 }, plan)).toBe("alex");
  });
  it("reverses a result when the game master overrides it", () => {
    const slot = createPlan(games.slice(0, 2))[1]!;
    const first = awardSlot({ alex: 0, audience: 0 }, slot, "alex");
    expect(awardSlot(first.scores, first.slot, "audience").scores).toEqual({ alex: 0, audience: 2 });
  });
  it("does not count a show sequence as a scored game", () => {
    const plan = createPlan(games.slice(0, 2));
    plan.splice(1, 0, { id: randomUUID(), position: 2, kind: "sequence", title: "Collage", minigameId: null, sequenceType: "collage", points: 0, winner: null });
    expect(normalizePlan(plan).map((slot) => slot.points)).toEqual([1, 0, 2]);
  });
});
