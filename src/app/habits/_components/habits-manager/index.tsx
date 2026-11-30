"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { IconCircleCheck, IconFlame, IconPlus, IconRepeat, IconSearch } from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { EmptyState } from "@/components/empty-state";
import { SearchBar } from "@/components/search-bar";
import { TaskFab } from "@/components/task-fab";
import { Button } from "@/components/ui/button";

import { calculateHabitStreak, sortHabitsBySchedule } from "@/features/habits/utils/time-utils";

import { toHtmlDateValue } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

import { db } from "@/db/database";

import { HabitItem } from "../habit-item";

export function HabitsManager() {
  const router = useRouter();
  const { language, t } = useTranslation();
  const isFa = language === "fa";

  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));
  const [searchQuery, setSearchQuery] = useState("");
  const [frequencyFilter, setFrequencyFilter] = useState<"all" | "daily" | "specific_days">("all");

  const habitsInDb = useLiveQuery(() => db.habits.toArray(), []);
  const logsInDb = useLiveQuery(() => db.habitLogs.toArray(), []);
  const categoriesInDb = useLiveQuery(() => db.categories.orderBy("order").toArray(), []);

  const allHabits = useMemo(() => sortHabitsBySchedule(habitsInDb ?? []), [habitsInDb]);
  const allLogs = useMemo(() => logsInDb ?? [], [logsInDb]);
  const categories = useMemo(() => categoriesInDb ?? [], [categoriesInDb]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of allLogs) {
      if (!log.completed) continue;
      let set = map.get(log.habitId);
      if (!set) {
        set = new Set<string>();
        map.set(log.habitId, set);
      }
      set.add(log.dateKey);
    }
    return map;
  }, [allLogs]);

  const { bestStreak, completedTodayCount, scheduledTodayCount } = useMemo(() => {
    const todayDayOfWeek = new Date(`${todayKey}T12:00:00`).getDay();
    let scheduled = 0;
    let completed = 0;
    let maxStreak = 0;
    for (const habit of allHabits) {
      const dates = logsByHabit.get(habit.id) ?? new Set<string>();
      const streak = calculateHabitStreak(habit, dates);
      if (streak > maxStreak) maxStreak = streak;
      const isScheduledToday =
        habit.frequencyType === "daily" || habit.targetDays.includes(todayDayOfWeek);
      if (isScheduledToday) {
        scheduled += 1;
        if (dates.has(todayKey)) completed += 1;
      }
    }
    return {
      bestStreak: maxStreak,
      completedTodayCount: completed,
      scheduledTodayCount: scheduled,
    };
  }, [allHabits, logsByHabit, todayKey]);

  const filteredHabits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allHabits.filter((h) => {
      if (frequencyFilter !== "all" && h.frequencyType !== frequencyFilter) return false;
      if (!q) return true;
      return h.title.toLowerCase().includes(q) || Boolean(h.description?.toLowerCase().includes(q));
    });
  }, [allHabits, frequencyFilter, searchQuery]);

  return (
    <div className="space-y-3">
      <h1 className="font-bold text-neutral-900 text-xl tracking-tight dark:text-neutral-100">
        {t.habits.title}
      </h1>

      {allHabits.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-black/[0.05] dark:bg-neutral-900/90 dark:ring-white/8">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <IconCircleCheck size={15} stroke={2.1} />
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {completedTodayCount}/{scheduledTodayCount}
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {isFa ? "امروز" : "Today"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-black/[0.05] dark:bg-neutral-900/90 dark:ring-white/8">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange-500/12 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
              <IconFlame size={15} stroke={2.1} />
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {bestStreak}
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {isFa ? "بهترین استریک" : "Best streak"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-black/[0.05] dark:bg-neutral-900/90 dark:ring-white/8">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <IconRepeat size={15} stroke={2.1} />
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {allHabits.length}
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {isFa ? "روتین‌ها" : "Routines"}
              </span>
            </div>
          </div>
        </div>
      )}

      {allHabits.length > 0 && (
        <SearchBar
          placeholder={isFa ? "جستجو در عادت‌ها..." : "Search habits..."}
          value={searchQuery}
          onChange={setSearchQuery}
        />
      )}

      {allHabits.length > 1 && (
        <div className="grid w-full grid-cols-3 gap-1 rounded-xl bg-neutral-200/75 p-1 sm:inline-flex sm:w-auto dark:bg-neutral-800/80">
          {(
            [
              { key: "all", label: isFa ? "همه" : "All" },
              { key: "daily", label: isFa ? "روزانه" : "Daily" },
              { key: "specific_days", label: isFa ? "هفتگی" : "Weekly" },
            ] as const
          ).map(({ key, label }) => {
            const isActive = frequencyFilter === key;
            return (
              <button
                key={key}
                type="button"
                className={cn(
                  "flex min-h-9 select-none items-center justify-center rounded-lg px-3 py-1 font-medium text-xs transition-all active:scale-[0.98]",
                  isActive
                    ? "bg-white text-neutral-900 shadow-xs ring-1 ring-black/5 dark:bg-neutral-700/90 dark:text-white dark:ring-white/10"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200",
                )}
                onClick={() => setFrequencyFilter(key)}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {/* List or Empty State */}
      {allHabits.length === 0 ? (
        <EmptyState
          framed
          description={t.habits.emptyAllDesc}
          icon={IconFlame}
          title={t.habits.emptyAllTitle}
          action={
            <Button
              className="min-h-10 gap-1.5 rounded-xl px-5"
              size="sm"
              type="button"
              onClick={() => router.push("/habits/new")}
            >
              <IconPlus size={15} stroke={2.4} />
              <span>{t.habits.addHabit}</span>
            </Button>
          }
        />
      ) : filteredHabits.length === 0 ? (
        <EmptyState
          icon={IconSearch}
          title={isFa ? "عادتی پیدا نشد" : "No matching habits"}
          description={
            isFa
              ? "عادت دیگری با این فیلتر یا جستجو پیدا نشد."
              : "Try a different filter or search query."
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredHabits.map((habit) => (
            <HabitItem
              category={habit.categoryId ? categoryMap.get(habit.categoryId) : undefined}
              completedDateKeys={logsByHabit.get(habit.id) ?? new Set()}
              dateKey={todayKey}
              habit={habit}
              isTodayView={false}
              key={habit.id}
              mode="manage"
            />
          ))}
        </div>
      )}

      {/* Floating Action Button */}
      <TaskFab ariaLabel={t.habits.addHabit} onClick={() => router.push("/habits/new")} />
    </div>
  );
}
