import { beforeEach, describe, expect, it } from "vitest";

import { getGamificationProfile } from "@/features/rewards/services/gamification";

import { db } from "@/db/database";

import { completeFocusSession, FOCUS_COIN_REWARD } from "../focus-service";

import "fake-indexeddb/auto";

describe("focus-service", () => {
  beforeEach(async () => {
    await db.focusSessions.clear();
    await db.settings.clear();
    await db.coinLogs.clear();
  });

  it("records focus session linked to a task and awards FoxCoins", async () => {
    const res = await completeFocusSession({
      durationMinutes: 25,
      mode: "focus",
      taskId: "task-123",
      taskTitle: "Write docs",
    });

    expect(res.coinsEarned).toBe(FOCUS_COIN_REWARD);
    expect(res.session.taskId).toBe("task-123");
    expect(res.session.taskTitle).toBe("Write docs");

    const saved = await db.focusSessions.get(res.session.id);
    expect(saved?.durationMinutes).toBe(25);

    const profile = await getGamificationProfile();
    expect(profile.coins).toBe(FOCUS_COIN_REWARD);
  });

  it("records break session without awarding FoxCoins", async () => {
    const res = await completeFocusSession({
      durationMinutes: 5,
      mode: "short_break",
    });

    expect(res.coinsEarned).toBe(0);
    const profile = await getGamificationProfile();
    expect(profile.coins).toBe(0);
  });
});
