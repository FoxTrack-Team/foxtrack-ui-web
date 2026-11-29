"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { IconCheck, IconCoin, IconGift, IconSparkles } from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useSettings } from "@/providers/settings-provider";

import { EmptyState } from "@/components/empty-state";
import { SearchBar } from "@/components/search-bar";
import { TaskFab } from "@/components/task-fab";

import { RewardIcon } from "@/features/rewards/components/reward-icon";
import { redeemReward } from "@/features/rewards/services/gamification";

import { cn } from "@/lib/utils";

import { db } from "@/db/database";

type ShopFilter = "all" | "ready";

export function RewardsShop() {
  const router = useRouter();
  const { language } = useSettings();
  const isFa = language === "fa";

  const coinsRow = useLiveQuery(() => db.settings.get("gamification_coins"), []);
  const rewardsInDb = useLiveQuery(() => db.rewards.orderBy("cost").toArray(), []);
  const rewards = useMemo(() => rewardsInDb ?? [], [rewardsInDb]);

  const [filter, setFilter] = useState<ShopFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [redeemFeedback, setRedeemFeedback] = useState<string | null>(null);

  const coins = Math.max(0, Number(coinsRow?.value ?? 0) || 0);
  const readyCount = useMemo(() => rewards.filter((r) => coins >= r.cost).length, [rewards, coins]);

  const filteredRewards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rewards.filter((r) => {
      if (filter === "ready" && coins < r.cost) return false;
      if (q && !r.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rewards, filter, coins, searchQuery]);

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
    <div className="space-y-4 pb-4">
      {/* Apple Storefront Header Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-white via-amber-50/45 to-orange-50/70 p-4 shadow-2xs ring-1 ring-orange-500/15 dark:from-neutral-900 dark:via-neutral-900 dark:to-orange-950/20 dark:ring-white/10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-bold text-base text-neutral-900 tracking-tight dark:text-neutral-100">
              {isFa ? "فروشگاه پاداش‌ها" : "Rewards Shop"}
            </h1>
            <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
              {readyCount > 0
                ? isFa
                  ? `${readyCount} جایزه آماده دریافت است`
                  : `${readyCount} reward${readyCount > 1 ? "s" : ""} ready to claim`
                : isFa
                  ? "با سکه‌هات به خودت جایزه بده"
                  : "Treat yourself with FoxCoins"}
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-3.5 py-2 font-bold text-amber-700 text-sm tabular-nums ring-1 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300">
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

      {rewards.length > 0 && (
        <div className="space-y-2.5">
          <SearchBar
            placeholder={isFa ? "جستجو در پاداش‌ها..." : "Search rewards..."}
            value={searchQuery}
            onChange={setSearchQuery}
          />

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-200/70 p-1 dark:bg-neutral-800/80">
            <button
              aria-pressed={filter === "all"}
              type="button"
              className={cn(
                "flex min-h-10 items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium text-xs tabular-nums transition-all active:scale-[0.98]",
                filter === "all"
                  ? "bg-white text-neutral-900 shadow-xs ring-1 ring-black/5 dark:bg-neutral-700/90 dark:text-white dark:ring-white/10"
                  : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200",
              )}
              onClick={() => setFilter("all")}
            >
              <span>{isFa ? "همه" : "All"}</span>
              <span className="text-[11px] opacity-70">{rewards.length}</span>
            </button>
            <button
              aria-pressed={filter === "ready"}
              type="button"
              className={cn(
                "flex min-h-10 items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium text-xs tabular-nums transition-all active:scale-[0.98]",
                filter === "ready"
                  ? "bg-white text-neutral-900 shadow-xs ring-1 ring-black/5 dark:bg-neutral-700/90 dark:text-white dark:ring-white/10"
                  : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200",
              )}
              onClick={() => setFilter("ready")}
            >
              <span>{isFa ? "آماده دریافت" : "Ready"}</span>
              <span className="text-[11px] opacity-70">{readyCount}</span>
            </button>
          </div>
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
      ) : filteredRewards.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center text-neutral-500 text-xs shadow-2xs dark:bg-neutral-900/80 dark:text-neutral-400">
          {isFa ? "جایزه‌ای با این مشخصات پیدا نشد." : "No matching rewards found."}
        </div>
      ) : (
        /* 2-Column Apple Storefront Grid */
        <div className="grid grid-cols-2 gap-3">
          {filteredRewards.map((reward) => {
            const canAfford = coins >= reward.cost;
            const pct = Math.min(100, Math.round((coins / reward.cost) * 100));
            const remaining = Math.max(0, reward.cost - coins);

            return (
              <div
                key={reward.id}
                role="button"
                tabIndex={0}
                className={cn(
                  "group flex cursor-pointer flex-col justify-between rounded-2xl bg-white p-3.5 shadow-2xs transition-all hover:bg-neutral-50/80 active:scale-[0.98] dark:bg-neutral-900/85 dark:hover:bg-neutral-900",
                  canAfford && "ring-1 ring-orange-500/30 dark:ring-orange-500/35",
                )}
                onClick={() => router.push(`/more/rewards/shop/edit?id=${reward.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/more/rewards/shop/edit?id=${reward.id}`);
                  }
                }}
              >
                {/* Top Row: Large Icon Squircle + Status/Count Badge */}
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={cn(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 transition-colors",
                        canAfford
                          ? "bg-gradient-to-br from-orange-500/18 to-amber-500/10 text-orange-600 ring-orange-500/25 dark:text-orange-400"
                          : "bg-amber-500/10 text-amber-600 ring-amber-500/15 dark:bg-amber-500/15 dark:text-amber-400",
                      )}
                    >
                      <RewardIcon iconId={reward.icon} size={23} stroke={1.9} />
                    </div>

                    {canAfford ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-2 py-0.5 font-semibold text-[10px] text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                        <IconCheck size={10} stroke={2.5} />
                        <span>{isFa ? "آماده" : "Ready"}</span>
                      </span>
                    ) : reward.redeemedCount > 0 ? (
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-[10px] text-neutral-500 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
                        {reward.redeemedCount}×
                      </span>
                    ) : null}
                  </div>

                  {/* Title & Progress Subtitle */}
                  <h3 className="mt-3 line-clamp-2 min-h-[2.25rem] font-semibold text-neutral-900 text-sm leading-snug dark:text-neutral-100">
                    {reward.title}
                  </h3>

                  {!canAfford ? (
                    <div className="mt-2 space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-neutral-400 tabular-nums dark:text-neutral-500">
                        {isFa ? `${remaining} سکه مانده` : `${remaining} left`}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-[10px] text-neutral-400 tabular-nums dark:text-neutral-500">
                      {reward.redeemedCount > 0
                        ? isFa
                          ? `${reward.redeemedCount} بار دریافت‌شده`
                          : `Redeemed ${reward.redeemedCount}x`
                        : isFa
                          ? "قابل دریافت"
                          : "Ready to claim"}
                    </p>
                  )}
                </div>

                {/* Bottom Full-Width Pill Redeem Button */}
                <button
                  disabled={!canAfford}
                  type="button"
                  className={cn(
                    "mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full px-3 font-semibold text-xs tabular-nums transition-all active:scale-95",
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
