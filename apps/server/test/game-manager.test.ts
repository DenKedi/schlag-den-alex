import { describe, expect, it } from "vitest";
import { GameManager } from "../src/gameManager.js";
import { MemorySessionRepository } from "../src/repository.js";
import { minigames } from "../src/generated/minigames.js";

describe("GameManager", () => {
  it("accepts only the first buzzer press in the single show", async () => {
    const manager = new GameManager(new MemorySessionRepository(), minigames);
    const alexInvite = await manager.createAlexInvite();
    await manager.join("socket-alex", {
      role: "player", deviceToken: "device-alex", side: "alex", displayName: "Alex", alexInviteToken: alexInvite.token,
    });
    await manager.join("socket-guest", {
      role: "player", deviceToken: "device-guest", side: "audience", displayName: "Chris",
    });
    await manager.command({ type: "START_GAME" });
    const results = await Promise.allSettled([
      manager.pressBuzzer("socket-alex"), manager.pressBuzzer("socket-guest"),
    ]);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect((await manager.getSnapshot()).buzzer.winner?.displayName).toBe("Alex");
  });

  it("restores the durable show but not participants", async () => {
    const repository = new MemorySessionRepository();
    const firstManager = new GameManager(repository, minigames);
    const alexInvite = await firstManager.createAlexInvite();
    await firstManager.join("socket", {
      role: "player", deviceToken: "temporary-device", side: "alex", displayName: "Alex", alexInviteToken: alexInvite.token,
    });
    await firstManager.command({ type: "AWARD_WINNER", winner: "alex" });

    const restartedManager = new GameManager(repository, minigames);
    const restored = await restartedManager.getSnapshot();
    expect(restored.session.scores.alex).toBe(1);
    expect(restored.participants).toEqual([]);
  });

  it("requires a Game Master invite and keeps exactly one Alex device", async () => {
    const manager = new GameManager(new MemorySessionRepository(), minigames);
    await expect(manager.join("unauthorized-socket", {
      role: "player", deviceToken: "unauthorized-device", side: "alex", displayName: "Alex",
    })).rejects.toMatchObject({ protocol: { code: "FORBIDDEN" } });

    const firstInvite = await manager.createAlexInvite();
    await manager.join("first-alex-socket", {
      role: "player", deviceToken: "first-alex-device", side: "alex", displayName: "Alex", alexInviteToken: firstInvite.token,
    });
    const replacementInvite = await manager.createAlexInvite();
    const replacement = await manager.join("replacement-alex-socket", {
      role: "player", deviceToken: "replacement-alex-device", side: "alex", displayName: "Alex", alexInviteToken: replacementInvite.token,
    });

    expect(replacement.disconnectSocketId).toBe("first-alex-socket");
    expect(replacement.snapshot.participants.filter((participant) => participant.side === "alex"))
      .toEqual([expect.objectContaining({ participantId: "replacement-alex-device" })]);
    await expect(manager.join("reused-invite-socket", {
      role: "player", deviceToken: "third-alex-device", side: "alex", displayName: "Alex", alexInviteToken: replacementInvite.token,
    })).rejects.toMatchObject({ protocol: { code: "FORBIDDEN" } });
  });

  it("keeps sequences point-free and numbers only minigames", async () => {
    const manager = new GameManager(new MemorySessionRepository(), minigames);
    await manager.command({ type: "ADD_SEQUENCE", afterIndex: 0, title: "Bildercollage", sequenceType: "collage" });
    await manager.command({ type: "ADD_MINIGAME", afterIndex: 1, minigameId: "buzzer" });
    const plan = (await manager.getSnapshot()).session.plan;
    expect(plan.map(({ kind, points }) => [kind, points])).toEqual([
      ["minigame", 1], ["sequence", 0], ["minigame", 2],
    ]);
  });
});
