"use client";

import { useState } from "react";
import Link from "next/link";

import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconChevronLeft,
  IconChevronRight,
  IconCoin,
  IconFlame,
  IconGift,
  IconShield,
  IconSparkles,
  IconWallet,
} from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useSettings } from "@/providers/settings-provider";

import { Button } from "@/components/ui/button";

import {
  buyStreakFreeze,
  FREEZE_COST,
  MAX_FREEZES,
  setStrictMode,
} from "@/features/rewards/services/gamification";
import type { CoinLog } from "@/features/rewards/types";

import { toHtmlDateValue } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

import { db } from "@/db/database";

function getReasonLabel(reason: CoinLog["reason"], isFa: boolean): string {
  switch (reason) {
    case "habit":
      return isFa ? "تکمیل عادت" : "Habit completed";
    case "task":
      return isFa ? "تکمیل تسک" : "Task completed";
    case "daily_bonus":
      return isFa ? "پاداش تکمیل روز" : "All-Done Daily Bonus";
    case "focus":
      return isFa ? "جلسه پومودورو" : "Pomodoro session";
    case "freeze":
      return isFa ? "سپر محافظ استریک" : "Streak Freeze";
    case "penalty":
      return isFa ? "جریمه حالت سخت‌گیرانه" : "Strict Mode penalty";
    case "redeem":
      return isFa ? "دریافت پاداش" : "Reward redeemed";
  }
}

export function RewardsManager() {
  const { isRtl, language, t } = useSettings();
  const isFa = language === "fa";
  const ForwardChevron = isRtl ? IconChevronLeft : IconChevronRight;

  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));
  const settingsRows = useLiveQuery(() => db.settings.toArray(), []) ?? [];
  const rewards = useLiveQuery(() => db.rewards.orderBy("cost").toArray(), []) ?? [];
  const recentLogs =
    useLiveQuery(() => db.coinLogs.orderBy("createdAt").reverse().limit(6).toArray(), []) ?? [];
  const todayLogs =
    useLiveQuery(() => db.coinLogs.where("dateKey").equals(todayKey).toArray(), [todayKey]) ?? [];

  const [feedback, setFeedback] = useState<string | null>(null);

  const settingsMap = new Map(settingsRows.map((r) => [r.key, r.value]));
  const coins = Math.max(0, Number(settingsMap.get("gamification_coins") ?? 0) || 0);
  const freezes = Math.max(
    0,
    Math.min(MAX_FREEZES, Number(settingsMap.get("gamification_freezes") ?? 0) || 0),
  );
  const strictMode = settingsMap.get("gamification_strict_mode") === "true";

  const todayEarned = todayLogs.filter((l) => l.amount > 0).reduce((sum, l) => sum + l.amount, 0);
  const readyRewardsCount = rewards.filter((r) => coins >= r.cost).length;

  async function handleBuyFreeze() {
    const res = await buyStreakFreeze();
    if (res.ok) {
      setFeedback(isFa ? "سپر محافظ اضافه شد!" : "Streak Freeze added!");
      setTimeout(() => setFeedback(null), 2500);
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <div>
        <h1 className="font-bold text-base text-neutral-900 tracking-tight dark:text-neutral-100">
          {t.more.rewardsTitle}
        </h1>
        <p className="mt-0.5 text-neutral-500 text-xs dark:text-neutral-400">
          {t.more.rewardsDesc}
        </p>
      </div>

      {feedback && (
        <div
          className="fade-in flex animate-in items-center gap-2 rounded-2xl bg-orange-500/12 px-3.5 py-2.5 font-medium text-orange-700 text-xs ring-1 ring-orange-500/20 duration-150 dark:bg-orange-500/15 dark:text-orange-300"
          role="status"
        >
          <IconSparkles className="shrink-0" size={16} stroke={2} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Apple Card-inspired FoxCoins Wallet Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-amber-50/50 to-orange-50/80 p-5 text-neutral-900 shadow-2xs ring-1 ring-orange-500/15 dark:from-neutral-900 dark:via-neutral-900 dark:to-orange-950/25 dark:text-neutral-100 dark:ring-white/10">
        {/* Subtle ambient accent glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-orange-500/10 blur-2xl dark:bg-orange-500/15"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/10 px-2.5 py-1 font-medium text-[11px] text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
              <IconWallet size={13} stroke={2} />
              <span>{isFa ? "کیف پول فاکس‌کوین" : "FoxCoins Wallet"}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2 tabular-nums">
              <span className="font-bold text-4xl text-neutral-900 tracking-tight dark:text-white">
                {coins}
              </span>
              <span className="font-medium text-neutral-500 text-xs dark:text-neutral-400">
                {isFa ? "سکه" : "coins"}
              </span>
            </div>
          </div>

          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
            <IconCoin size={24} stroke={2} />
          </div>
        </div>

        {/* Mini Metrics Row inside Card */}
        <div className="relative mt-4 grid grid-cols-2 gap-2 border-neutral-200/70 border-t pt-3 text-xs tabular-nums dark:border-white/10">
          <div>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
              {isFa ? "درآمد امروز" : "Earned Today"}
            </p>
            <p className="mt-0.5 font-bold text-emerald-600 text-sm dark:text-emerald-400">
              +{todayEarned}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-neutral-500 dark:text-neutral-400">
              {isFa ? "جایزه‌های آماده" : "Ready Rewards"}
            </p>
            <p className="mt-0.5 font-bold text-neutral-900 text-sm dark:text-white">
              {readyRewardsCount} / {rewards.length}
            </p>
          </div>
        </div>
      </section>

      {/* Link to Dedicated Rewards Shop */}
      <Link
        className="group flex min-h-[64px] items-center justify-between gap-3 rounded-2xl bg-white p-3.5 shadow-2xs transition-colors hover:bg-neutral-50/80 active:scale-[0.99] dark:bg-neutral-900/80 dark:hover:bg-neutral-800/40"
        href="/more/rewards/shop"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400">
            <IconGift size={20} stroke={1.9} />
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold text-neutral-900 text-sm sm:text-xs dark:text-neutral-100">
              {isFa ? "فروشگاه پاداش‌های شخصی" : "Personal Rewards Shop"}
            </h2>
            <p className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
              {readyRewardsCount > 0
                ? isFa
                  ? `${readyRewardsCount} جایزه الان آماده دریافت هست!`
                  : `${readyRewardsCount} reward${readyRewardsCount > 1 ? "s" : ""} ready to claim`
                : isFa
                  ? "ساخت و دریافت پاداش‌های دلخواه"
                  : "Create & redeem personal rewards"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-neutral-600 text-xs tabular-nums dark:bg-neutral-800 dark:text-neutral-300">
            {rewards.length}
          </span>
          <ForwardChevron
            className="h-4 w-4 text-neutral-400 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-neutral-500"
            stroke={2}
          />
        </div>
      </Link>

      {/* Apple-style Grouped Settings Card: Streak Freeze + Strict Mode */}
      <section className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-2xs dark:divide-neutral-800/60 dark:bg-neutral-900/80">
        {/* Streak Freeze */}
        <div className="flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-600 ring-1 ring-sky-500/20 dark:bg-sky-500/15 dark:text-sky-400">
              <IconShield size={20} stroke={1.9} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-semibold text-neutral-900 text-sm sm:text-xs dark:text-neutral-100">
                  {isFa ? "سپر محافظ استریک" : "Streak Freeze"}
                </h2>
                <div className="flex items-center gap-1">
                  {Array.from({ length: MAX_FREEZES }, (_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "inline-block h-2.5 w-2.5 rounded-full transition-colors",
                        i < freezes ? "bg-sky-500" : "bg-neutral-200 dark:bg-neutral-700",
                      )}
                    />
                  ))}
                </div>
              </div>
              <p className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                {isFa
                  ? `محافظت خودکار از استریک در روزهای فراموش‌شده (${freezes}/${MAX_FREEZES})`
                  : `Protects your streak if you miss a day (${freezes}/${MAX_FREEZES})`}
              </p>
            </div>
          </div>

          <Button
            className="min-h-11 w-full gap-1.5 rounded-xl sm:min-h-9 sm:w-auto"
            disabled={freezes >= MAX_FREEZES || coins < FREEZE_COST}
            size="sm"
            type="button"
            variant="outline"
            onClick={handleBuyFreeze}
          >
            <IconCoin className="text-amber-500" size={15} stroke={2} />
            <span>
              {freezes >= MAX_FREEZES
                ? isFa
                  ? "تکمیل"
                  : "Maxed"
                : isFa
                  ? `خرید · ${FREEZE_COST}`
                  : `Buy · ${FREEZE_COST}`}
            </span>
          </Button>
        </div>

        {/* Strict Mode Penalty */}
        <div className="flex items-center justify-between gap-3 p-3.5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400">
              <IconFlame size={20} stroke={1.9} />
            </div>
            <div>
              <h2 className="font-semibold text-neutral-900 text-sm sm:text-xs dark:text-neutral-100">
                {isFa ? "حالت سخت‌گیرانه (جریمه)" : "Strict Mode (Penalty)"}
              </h2>
              <p className="mt-0.5 text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                {isFa
                  ? "کسر ۵ سکه برای هر عادت انجام‌نشده (موجودی منفی نمی‌شود)"
                  : "Deduct 5 coins for missed habits (balance never goes below 0)"}
              </p>
            </div>
          </div>

          <button
            aria-checked={strictMode}
            aria-label={isFa ? "حالت سخت‌گیرانه" : "Strict Mode"}
            role="switch"
            type="button"
            className={cn(
              "relative inline-flex h-8 w-13 shrink-0 items-center rounded-full p-1 transition-colors",
              strictMode ? "bg-rose-500" : "bg-neutral-300 dark:bg-neutral-700",
            )}
            onClick={() => void setStrictMode(!strictMode)}
          >
            <span
              className={cn(
                "h-6 w-6 rounded-full bg-white shadow-xs transition-transform",
                strictMode ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0",
              )}
            />
          </button>
        </div>
      </section>

      {/* Apple Wallet-style Recent Coin Activity */}
      <div className="space-y-2">
        <h2 className="px-1 font-semibold text-neutral-700 text-xs dark:text-neutral-300">
          {isFa ? "آخرین فعالیت‌های سکه" : "Recent Activity"}
        </h2>

        {recentLogs.length === 0 ? (
          <div className="rounded-2xl bg-white p-4 text-center text-neutral-500 text-xs shadow-2xs dark:bg-neutral-900/80 dark:text-neutral-400">
            {isFa
              ? "هنوز تراکنشی ثبت نشده است."
              : "No coin activity yet. Complete a task, habit, or Pomodoro!"}
          </div>
        ) : (
          <div className="divide-y divide-neutral-100 overflow-hidden rounded-2xl bg-white shadow-2xs dark:divide-neutral-800/60 dark:bg-neutral-900/80">
            {recentLogs.map((log) => {
              const isPositive = log.amount >= 0;
              return (
                <div
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs tabular-nums"
                  key={log.id}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                        isPositive
                          ? "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                          : "bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
                      )}
                    >
                      {isPositive ? (
                        <IconArrowDownLeft size={14} stroke={2.2} />
                      ) : (
                        <IconArrowUpRight size={14} stroke={2.2} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-800 dark:text-neutral-200">
                        {getReasonLabel(log.reason, isFa)}
                      </p>
                      <p className="text-[10px] text-neutral-400 dark:text-neutral-500">
                        {log.dateKey}
                      </p>
                    </div>
                  </div>
                  <span
                    dir="ltr"
                    className={cn(
                      "shrink-0 font-bold",
                      isPositive
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400",
                    )}
                  >
                    {log.amount > 0 ? `+${log.amount}` : log.amount}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
