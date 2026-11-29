import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db/database";

import {
  awardHabitCompletion,
  awardTaskCompletion,
  buyStreakFreeze,
  createReward,
  DAILY_ALL_DONE_BONUS,
  estimateDailyCoins,
  FREEZE_COST,
  getGamificationProfile,
  getStreakMultiplier,
  processYesterdayMissedHabits,
  redeemReward,
  setStrictMode,
} from "../gamification";

import "fake-indexeddb/auto";

describe("gamification", () => {
  beforeEach(async () => {
    await db.settings.clear();
    await db.rewards.clear();
    await db.coinLogs.clear();
    await db.habits.clear();
    await db.habitLogs.clear();
  });

  it("computes streak multipliers accurately", () => {
    expect(getStreakMultiplier(0)).toBe(1);
    expect(getStreakMultiplier(2)).toBe(1);
    expect(getStreakMultiplier(3)).toBe(1.2);
    expect(getStreakMultiplier(7)).toBe(1.5);
    expect(getStreakMultiplier(21)).toBe(2);
  });

  it("estimates daily coins dynamically based on active habits count", () => {
    expect(estimateDailyCoins(0)).toBe(30);
    expect(estimateDailyCoins(5)).toBe(70);
  });

  it("awards and reverts coins on task and habit completion", async () => {
    await awardTaskCompletion("t1", true);
    await awardHabitCompletion("h1", "2026-11-28", true, 7); // 10 * 1.5 = 15

    let profile = await getGamificationProfile();
    expect(profile.coins).toBe(20);

    await awardTaskCompletion("t1", false);
    profile = await getGamificationProfile();
    expect(profile.coins).toBe(15);
  });

  it("allows buying streak freeze and redeeming rewards when coins suffice", async () => {
    // Earn 100 coins
    for (let i = 0; i < 5; i++) {
      await awardHabitCompletion(`h-${i}`, "2026-11-28", true, 21); // 20 each
    }

    const freezeRes = await buyStreakFreeze();
    expect(freezeRes.ok).toBe(true);
    expect(freezeRes.profile.freezes).toBe(1);
    expect(freezeRes.profile.coins).toBe(100 - FREEZE_COST);

    const reward = await createReward("Coffee", 40);
    const redeemRes = await redeemReward(reward.id);
    expect(redeemRes.ok).toBe(true);
    expect(redeemRes.profile.coins).toBe(10);

    const updatedReward = await db.rewards.get(reward.id);
    expect(updatedReward?.redeemedCount).toBe(1);
  });

  it("awards and reverts All-Done Daily Bonus when all scheduled habits are completed", async () => {
    const now = Date.now();
    await db.habits.add({
      archived: false,
      categoryId: null,
      createdAt: now,
      endTime: null,
      frequencyType: "daily",
      id: "h-daily-1",
      order: 0,
      reminderEnabled: true,
      reminderTime: null,
      startTime: null,
      targetDays: [0, 1, 2, 3, 4, 5, 6],
      title: "Read",
      updatedAt: now,
    });

    await db.habitLogs.put({
      completed: true,
      dateKey: "2026-11-30",
      habitId: "h-daily-1",
      id: "h-daily-1_2026-11-30",
      updatedAt: now,
    });

    await awardHabitCompletion("h-daily-1", "2026-11-30", true, 0);
    let profile = await getGamificationProfile();
    expect(profile.coins).toBe(10 + DAILY_ALL_DONE_BONUS);

    // Unchecking reverts both habit coin and daily bonus
    await db.habitLogs.put({
      completed: false,
      dateKey: "2026-11-30",
      habitId: "h-daily-1",
      id: "h-daily-1_2026-11-30",
      updatedAt: now + 1,
    });
    await awardHabitCompletion("h-daily-1", "2026-11-30", false, 0);
    profile = await getGamificationProfile();
    expect(profile.coins).toBe(0);
  });

  it("consumes streak freeze or applies Strict Mode penalty for missed yesterday habits", async () => {
    const now = new Date("2026-11-30T10:00:00");
    await db.habits.add({
      archived: false,
      categoryId: null,
      createdAt: now.getTime(),
      endTime: null,
      frequencyType: "daily",
      id: "h-missed",
      order: 0,
      reminderEnabled: true,
      reminderTime: null,
      startTime: null,
      targetDays: [0, 1, 2, 3, 4, 5, 6],
      title: "Workout",
      updatedAt: now.getTime(),
    });

    await db.settings.bulkPut([
      { key: "gamification_last_checked_date", value: "2026-11-29" },
      { key: "gamification_coins", value: "60" },
      { key: "gamification_freezes", value: "1" },
    ]);
    await setStrictMode(true);

    // First check consumes freeze instead of deducting coins
    const res1 = await processYesterdayMissedHabits(now);
    expect(res1).toEqual({ missedCount: 1, penaltyCoins: 0, usedFreeze: true });
    expect((await getGamificationProfile()).freezes).toBe(0);
    expect((await getGamificationProfile()).coins).toBe(60);

    // Simulate next day missed without freeze -> deducts 5 coins
    const nextDay = new Date("2026-12-01T10:00:00");
    const res2 = await processYesterdayMissedHabits(nextDay);
    expect(res2).toEqual({ missedCount: 1, penaltyCoins: 5, usedFreeze: false });
    expect((await getGamificationProfile()).coins).toBe(55);
  });
});
