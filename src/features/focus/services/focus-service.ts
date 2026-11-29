import { getGamificationProfile } from "@/features/rewards/services/gamification";

import { toHtmlDateValue } from "@/lib/date-utils";

import { db } from "@/db/database";

import type { FocusMode, FocusSession } from "../types";

export const FOCUS_DURATIONS: Record<FocusMode, number> = {
  focus: 25,
  long_break: 15,
  short_break: 5,
};

export const FOCUS_COIN_REWARD = 10;

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `focus-${crypto.randomUUID()}`;
  }
  return `focus-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function completeFocusSession(params: {
  durationMinutes: number;
  mode: FocusMode;
  taskId?: string | null;
  taskTitle?: string;
}): Promise<{ coinsEarned: number; session: FocusSession }> {
  const now = Date.now();
  const dateKey = toHtmlDateValue(now);

  const session: FocusSession = {
    completedAt: now,
    dateKey,
    durationMinutes: Math.max(1, Math.round(params.durationMinutes)),
    id: generateSessionId(),
    mode: params.mode,
    taskId: params.taskId ?? null,
    taskTitle: params.taskTitle,
  };

  await db.focusSessions.add(session);

  let coinsEarned = 0;
  if (params.mode === "focus") {
    coinsEarned = FOCUS_COIN_REWARD;
    const profile = await getGamificationProfile();
    await Promise.all([
      db.settings.put({
        key: "gamification_coins",
        value: String(profile.coins + coinsEarned),
      }),
      db.coinLogs.add({
        amount: coinsEarned,
        createdAt: now,
        dateKey,
        entityId: params.taskId ?? session.id,
        id: `log-${now}-${Math.random().toString(36).slice(2, 7)}`,
        reason: "focus",
      }),
    ]);
  }

  return { coinsEarned, session };
}
