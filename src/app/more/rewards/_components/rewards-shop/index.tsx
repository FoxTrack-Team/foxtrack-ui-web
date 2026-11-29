"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
  IconChevronLeft,
  IconChevronRight,
  IconCoin,
  IconGift,
  IconSparkles,
} from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useSettings } from "@/providers/settings-provider";

import { EmptyState } from "@/components/empty-state";
import { TaskFab } from "@/components/task-fab";

import { RewardIcon } from "@/features/rewards/components/reward-icon";
import { redeemReward } from "@/features/rewards/services/gamification";

import { cn } from "@/lib/utils";

import { db } from "@/db/database";

export function RewardsShop() {
  const router = useRouter();
  const { isRtl, language } = useSettings();
  const isFa = language === "fa";
  const ForwardChevron = isRtl ? IconChevronLeft : IconChevronRight;

  const coinsRow = useLiveQuery(() => db.settings.get("gamification_coins"), []);
  const rewards = useLiveQuery(() => db.rewards.orderBy("cost").toArray(), []) ?? [];
  const [redeemFeedback, setRedeemFeedback] = useState<string | null>(null);

  const coins = Math.max(0, Number(coinsRow?.value ?? 0) || 0);
  const readyCount = rewards.filter((r) => coins >= r.cost).length;

  async function handleRedeem(
    e: React.MouseEvent<HTMLButtonElement>,
    rewardId: string,
    title: string,
  ) {
    e.stopPropagation();
    const res = await redeemReward(rewardId);
    if (res.ok) {
      setRedeemFeedback(isFa ? `پاداش «${title}» دریافت شد!` : `Redeemed "${title}"!`);
      setTimeout(() => setRedeemFeedback(null), 2500);
    }
  }

  return (
    <div className="space-y-4">
      {/* Apple Wallet-style Shop Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-amber-500/14 via-orange-500/8 to-white p-4 shadow-2xs ring-1 ring-amber-500/20 dark:from-amber-500/15 dark:via-orange-500/8 dark:to-neutral-900/90 dark:ring-amber-500/25">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-bold text-base text-neutral-900 tracking-tight dark:text-neutral-100">
              {isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
            </h1>
            <p className="mt-0.5 text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
              {readyCount > 0
                ? isFa
                  ? `${readyCount} جایزه آماده دریافت است`
                  : `${readyCount} reward${readyCount > 1 ? "s" : ""} ready to redeem`
                : isFa
                  ? "با سکه‌هات به خودت جایزه بده"
                  : "Treat yourself with FoxCoins"}
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-full bg-white/90 px-3.5 py-2 font-bold text-amber-700 text-sm tabular-nums shadow-2xs ring-1 ring-amber-500/20 dark:bg-neutral-800/90 dark:text-amber-300">
            <IconCoin className="text-amber-500" size={18} stroke={2.2} />
            <span>{coins}</span>
          </div>
        </div>
      </section>

      {redeemFeedback && (
        <div
          className="fade-in flex animate-in items-center gap-2 rounded-2xl bg-orange-500/12 px-3.5 py-2.5 font-medium text-orange-700 text-xs ring-1 ring-orange-500/20 duration-150 dark:bg-orange-500/15 dark:text-orange-300"
          role="status"
        >
          <IconSparkles className="shrink-0" size={16} stroke={2} />
          <span>{redeemFeedback}</span>
        </div>
      )}

      {rewards.length === 0 ? (
        <EmptyState
          framed
          icon={IconGift}
          title={isFa ? "هنوز پاداشی نساختی" : "No rewards yet"}
          description={
            isFa
              ? "پاداش‌های دلخواهت (مثل قهوه یا فیلم) رو بساز و با سکه‌هات بگیر."
              : "Create personal rewards (like coffee or movie time) and redeem them with FoxCoins."
          }
        />
      ) : (
        <div className="space-y-2.5">
          {rewards.map((reward) => {
            const canAfford = coins >= reward.cost;
            const pct = Math.min(100, Math.round((coins / reward.cost) * 100));
            return (
              <div
                key={reward.id}
                role="button"
                tabIndex={0}
                className={cn(
                  "group cursor-pointer rounded-2xl bg-white p-3.5 shadow-2xs transition-all hover:bg-neutral-50/80 active:scale-[0.99] dark:bg-neutral-900/80 dark:hover:bg-neutral-900",
                  canAfford && "ring-1 ring-orange-500/25 dark:ring-orange-500/30",
                )}
                onClick={() => router.push(`/more/rewards/shop/edit?id=${reward.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/more/rewards/shop/edit?id=${reward.id}`);
                  }
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 transition-colors",
                        canAfford
                          ? "bg-orange-500/12 text-orange-600 ring-orange-500/25 dark:bg-orange-500/20 dark:text-orange-400"
                          : "bg-amber-500/10 text-amber-600 ring-amber-500/15 dark:bg-amber-500/15 dark:text-amber-400",
                      )}
                    >
                      <RewardIcon iconId={reward.icon} size={20} stroke={1.9} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-semibold text-neutral-900 text-sm dark:text-neutral-100">
                          {reward.title}
                        </p>
                        <ForwardChevron
                          className="h-3.5 w-3.5 shrink-0 text-neutral-300 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5 dark:text-neutral-600"
                          stroke={2}
                        />
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
                        {isFa
                          ? `${reward.redeemedCount} بار دریافت‌شده`
                          : `Redeemed ${reward.redeemedCount}x`}
                      </p>
                    </div>
                  </div>

                  <button
                    disabled={!canAfford}
                    type="button"
                    className={cn(
                      "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 font-semibold text-xs tabular-nums transition-all active:scale-95",
                      canAfford
                        ? "bg-orange-500 text-white shadow-xs hover:bg-orange-600"
                        : "cursor-not-allowed bg-neutral-100 text-neutral-400 dark:bg-neutral-800 dark:text-neutral-500",
                    )}
                    onClick={(e) => void handleRedeem(e, reward.id, reward.title)}
                  >
                    <IconCoin size={14} stroke={2.1} />
                    <span>{reward.cost}</span>
                  </button>
                </div>

                {/* Progress Bar toward this reward when not yet affordable */}
                {!canAfford && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                      <div
                        className="h-full rounded-full bg-amber-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-medium text-[10px] text-neutral-400 tabular-nums dark:text-neutral-500">
                      {pct}%
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <TaskFab
        ariaLabel={isFa ? "افزودن پاداش جدید" : "Add new reward"}
        onClick={() => router.push("/more/rewards/shop/new")}
      />
    </div>
  );
}
