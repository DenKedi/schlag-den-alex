import { randomUUID } from "node:crypto";
import type { GameSlot, Scoreboard, Side } from "@sda/shared";

export const createPlan = (games: Array<{ id: string; title: string }>): GameSlot[] =>
  normalizePlan(games.map((game) => ({
    id: randomUUID(), position: 1, kind: "minigame" as const, title: game.title,
    minigameId: game.id, sequenceType: null, points: 1, winner: null,
  })));

export const normalizePlan = (plan: GameSlot[]): GameSlot[] => {
  let scoredPosition = 0;
  return plan.map((element, index) => {
    if (element.kind === "minigame") scoredPosition += 1;
    return {
      ...element,
      position: index + 1,
      points: element.kind === "minigame" ? scoredPosition : 0,
      winner: element.kind === "minigame" ? element.winner : null,
    };
  });
};
export const totalAvailablePoints = (plan: GameSlot[]) =>
  plan.reduce((total, slot) => total + slot.points, 0);
export const winningThreshold = (plan: GameSlot[]) =>
  Math.floor(totalAvailablePoints(plan) / 2) + 1;
export const overallWinner = (scores: Scoreboard, plan: GameSlot[]): Side | null => {
  const target = winningThreshold(plan);
  if (scores.alex >= target) return "alex";
  if (scores.audience >= target) return "audience";
  return null;
};
export const awardSlot = (scores: Scoreboard, slot: GameSlot, winner: Side) => {
  const nextScores = { ...scores };
  if (slot.winner) nextScores[slot.winner] = Math.max(0, nextScores[slot.winner] - slot.points);
  nextScores[winner] += slot.points;
  return { scores: nextScores, slot: { ...slot, winner } };
};
