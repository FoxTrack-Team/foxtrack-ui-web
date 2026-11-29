import { subDays } from "date-fns";

import { isHabitScheduledForDate } from "@/features/habits/utils/time-utils";

import { toHtmlDateValue } from "@/lib/date-utils";

import { db } from "@/db/database";

import type { CoinLog, Reward } from "../types";

export const FREEZE_COST = 50;
export const MAX_FREEZES = 2;
export const PENALTY_PER_MISSED_HABIT = 5;
export const TASK_COIN_REWARD = 5;
export const HABIT_BASE_COIN_REWARD = 10;
export const DAILY_ALL_DONE_BONUS = 20;

const SETTING_KEYS = {
  coins: "gamification_coins",
  freezes: "gamification_freezes",
  lastCheckedDate: "gamification_last_checked_date",
  strictMode: "gamification_strict_mode",
} as const;

export interface GamificationProfile {
  coins: number;
  freezes: number;
  strictMode: boolean;
}

export function getStreakMultiplier(streak: number): number {
  if (streak >= 21) return 2;
  if (streak >= 7) return 1.5;
  if (streak >= 3) return 1.2;
  return 1;
}

export function estimateDailyCoins(activeHabitsCount: number): number {
  return Math.max(30, activeHabitsCount * HABIT_BASE_COIN_REWARD + DAILY_ALL_DONE_BONUS);
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function getGamificationProfile(): Promise<GamificationProfile> {
  const rows = await db.settings
    .where("key")
    .anyOf([SETTING_KEYS.coins, SETTING_KEYS.freezes, SETTING_KEYS.strictMode])
    .toArray();

  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    coins: Math.max(0, Number(map.get(SETTING_KEYS.coins) ?? 0) || 0),
    freezes: Math.max(0, Math.min(MAX_FREEZES, Number(map.get(SETTING_KEYS.freezes) ?? 0) || 0)),
    strictMode: map.get(SETTING_KEYS.strictMode) === "true",
  };
}

async function saveProfile(profile: GamificationProfile): Promise<void> {
  await db.settings.bulkPut([
    { key: SETTING_KEYS.coins, value: String(Math.max(0, Math.round(profile.coins))) },
    {
      key: SETTING_KEYS.freezes,
      value: String(Math.max(0, Math.min(MAX_FREEZES, profile.freezes))),
    },
    { key: SETTING_KEYS.strictMode, value: String(profile.strictMode) },
  ]);
}

async function appendCoinLog(
  amount: number,
  reason: CoinLog["reason"],
  dateKey: string,
  entityId?: string,
): Promise<void> {
  await db.coinLogs.add({
    amount,
    createdAt: Date.now(),
    dateKey,
    entityId,
    id: generateId("log"),
    reason,
  });
}

export async function awardTaskCompletion(taskId: string, completed: boolean): Promise<number> {
  const profile = await getGamificationProfile();
  const delta = completed ? TASK_COIN_REWARD : -TASK_COIN_REWARD;

  await saveProfile({
    ...profile,
    coins: Math.max(0, profile.coins + delta),
  });
  await appendCoinLog(delta, "task", new Date().toISOString().slice(0, 10), taskId);
  return delta;
}

export async function awardHabitCompletion(
  habitId: string,
  dateKey: string,
  completed: boolean,
  streak: number,
): Promise<number> {
  const profile = await getGamificationProfile();
  const multiplier = getStreakMultiplier(streak);
  const baseCoins = Math.round(HABIT_BASE_COIN_REWARD * multiplier);
  const delta = completed ? baseCoins : -baseCoins;

  await saveProfile({
    ...profile,
    coins: Math.max(0, profile.coins + delta),
  });
  await appendCoinLog(delta, "habit", dateKey, habitId);
  await syncDailyAllDoneBonus(dateKey);
  return delta;
}

/** Awards or reverts the +20 All-Done Daily Bonus when all scheduled habits for dateKey are completed. */
export async function syncDailyAllDoneBonus(dateKey: string): Promise<number> {
  const [habits, logs, existingBonusLogs] = await Promise.all([
    db.habits.toArray(),
    db.habitLogs.where("dateKey").equals(dateKey).toArray(),
    db.coinLogs.where("dateKey").equals(dateKey).toArray(),
  ]);

  const targetDate = new Date(`${dateKey}T12:00:00`);
  const scheduledHabits = habits.filter(
    (h) => !h.archived && isHabitScheduledForDate(h, targetDate),
  );
  if (scheduledHabits.length === 0) return 0;

  const completedIds = new Set(logs.filter((l) => l.completed).map((l) => l.habitId));
  const allCompleted = scheduledHabits.every((h) => completedIds.has(h.id));
  const bonusNet = existingBonusLogs
    .filter((l) => l.reason === "daily_bonus")
    .reduce((sum, l) => sum + l.amount, 0);

  if (allCompleted && bonusNet <= 0) {
    const profile = await getGamificationProfile();
    await saveProfile({ ...profile, coins: profile.coins + DAILY_ALL_DONE_BONUS });
    await appendCoinLog(DAILY_ALL_DONE_BONUS, "daily_bonus", dateKey);
    return DAILY_ALL_DONE_BONUS;
  }

  if (!allCompleted && bonusNet > 0) {
    const profile = await getGamificationProfile();
    await saveProfile({ ...profile, coins: Math.max(0, profile.coins - DAILY_ALL_DONE_BONUS) });
    await appendCoinLog(-DAILY_ALL_DONE_BONUS, "daily_bonus", dateKey);
    return -DAILY_ALL_DONE_BONUS;
  }

  return 0;
}

export interface DailyPenaltyCheckResult {
  missedCount: number;
  penaltyCoins: number;
  usedFreeze: boolean;
}

/**
 * Checks yesterday's scheduled habits once per day.
 * Consumes a Streak Freeze if available; otherwise deducts 5 coins per missed habit when Strict Mode is enabled.
 */
export async function processYesterdayMissedHabits(
  now: Date = new Date(),
): Promise<DailyPenaltyCheckResult | null> {
  const todayKey = toHtmlDateValue(now.getTime());
  const lastRow = await db.settings.get(SETTING_KEYS.lastCheckedDate);
  if (lastRow?.value === todayKey) {
    return null;
  }

  // Always mark today as checked so we never double-charge on reload
  await db.settings.put({ key: SETTING_KEYS.lastCheckedDate, value: todayKey });

  // First-ever run: initialize baseline without charging for days before tracking started
  if (!lastRow?.value) {
    return null;
  }

  const yesterday = subDays(now, 1);
  const yesterdayKey = toHtmlDateValue(yesterday.getTime());

  const [habits, logs, profile] = await Promise.all([
    db.habits.toArray(),
    db.habitLogs.where("dateKey").equals(yesterdayKey).toArray(),
    getGamificationProfile(),
  ]);

  const scheduled = habits.filter((h) => !h.archived && isHabitScheduledForDate(h, yesterday));
  if (scheduled.length === 0) {
    return null;
  }

  const completedIds = new Set(logs.filter((l) => l.completed).map((l) => l.habitId));
  const missedCount = scheduled.filter((h) => !completedIds.has(h.id)).length;
  if (missedCount === 0) {
    return null;
  }

  if (profile.freezes > 0) {
    await saveProfile({ ...profile, freezes: profile.freezes - 1 });
    await appendCoinLog(0, "freeze", yesterdayKey);
    return { missedCount, penaltyCoins: 0, usedFreeze: true };
  }

  if (profile.strictMode) {
    const rawPenalty = missedCount * PENALTY_PER_MISSED_HABIT;
    const actualPenalty = Math.min(profile.coins, rawPenalty);
    if (actualPenalty > 0) {
      await saveProfile({ ...profile, coins: profile.coins - actualPenalty });
      await appendCoinLog(-actualPenalty, "penalty", yesterdayKey);
    }
    return { missedCount, penaltyCoins: actualPenalty, usedFreeze: false };
  }

  return null;
}

export async function buyStreakFreeze(): Promise<{ ok: boolean; profile: GamificationProfile }> {
  const profile = await getGamificationProfile();
  if (profile.freezes >= MAX_FREEZES || profile.coins < FREEZE_COST) {
    return { ok: false, profile };
  }
  const next: GamificationProfile = {
    ...profile,
    coins: profile.coins - FREEZE_COST,
    freezes: profile.freezes + 1,
  };
  await saveProfile(next);
  await appendCoinLog(-FREEZE_COST, "freeze", new Date().toISOString().slice(0, 10));
  return { ok: true, profile: next };
}

export async function setStrictMode(enabled: boolean): Promise<void> {
  const profile = await getGamificationProfile();
  await saveProfile({ ...profile, strictMode: enabled });
}

export async function createReward(title: string, cost: number, icon = "gift"): Promise<Reward> {
  const now = Date.now();
  const reward: Reward = {
    cost: Math.max(5, Math.round(cost)),
    createdAt: now,
    icon,
    id: generateId("reward"),
    redeemedCount: 0,
    title: title.trim(),
    updatedAt: now,
  };
  await db.rewards.add(reward);
  return reward;
}

export async function updateReward(
  rewardId: string,
  title: string,
  cost: number,
  icon = "gift",
): Promise<void> {
  await db.rewards.update(rewardId, {
    cost: Math.max(5, Math.round(cost)),
    icon,
    title: title.trim(),
    updatedAt: Date.now(),
  });
}

export async function redeemReward(
  rewardId: string,
): Promise<{ ok: boolean; profile: GamificationProfile }> {
  const [profile, reward] = await Promise.all([getGamificationProfile(), db.rewards.get(rewardId)]);
  if (!reward || profile.coins < reward.cost) {
    return { ok: false, profile };
  }
  const next: GamificationProfile = {
    ...profile,
    coins: profile.coins - reward.cost,
  };
  await Promise.all([
    saveProfile(next),
    db.rewards.update(rewardId, {
      redeemedCount: (reward.redeemedCount ?? 0) + 1,
      updatedAt: Date.now(),
    }),
    appendCoinLog(-reward.cost, "redeem", new Date().toISOString().slice(0, 10), rewardId),
  ]);
  return { ok: true, profile: next };
}

export async function deleteReward(rewardId: string): Promise<void> {
  await db.rewards.delete(rewardId);
}
