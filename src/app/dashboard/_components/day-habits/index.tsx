"use client";

import Link from "next/link";

import { IconFlame, IconRepeat } from "@tabler/icons-react";

import { HabitItem } from "@/app/habits/_components/habit-item";

import { useTranslation } from "@/providers/settings-provider";

import { Category } from "@/features/categories/types";
import { Habit } from "@/features/habits/types";
import { formatDuration, summarizeHabitDurations } from "@/features/habits/utils/time-utils";

interface DayHabitsProps {
  categories: Category[];
  dateKey: string;
  habits: Habit[];
  isTodaySelected: boolean;
  logsByHabit: Map<string, Set<string>>;
}

export function DayHabits({
  categories,
  dateKey,
  habits,
  isTodaySelected,
  logsByHabit,
}: DayHabitsProps) {
  const { language, t } = useTranslation();

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const completedIds = new Set(
    habits.filter((h) => logsByHabit.get(h.id)?.has(dateKey)).map((h) => h.id),
  );
  const completedCount = completedIds.size;
  const durationSummary = summarizeHabitDurations(habits, completedIds);

  return (
    <section className="space-y-2.5">
      {/* Symmetric Section Header */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-2">
          <IconRepeat className="text-emerald-500" size={16} stroke={2} />
          <h2 className="font-semibold text-neutral-800 text-xs tracking-tight sm:text-sm dark:text-neutral-200">
            {t.habits.title}
          </h2>
          <span className="rounded-full bg-neutral-200/75 px-2 py-0.5 font-medium text-[11px] text-neutral-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
            {completedCount}/{habits.length}
          </span>
          {durationSummary.totalMinutes > 0 && (
            <span className="rounded-full bg-neutral-200/75 px-2 py-0.5 font-medium text-[11px] text-neutral-600 tabular-nums dark:bg-neutral-800 dark:text-neutral-400">
              {formatDuration(durationSummary.totalMinutes, language)}
            </span>
          )}
        </div>

        <Link
          className="font-medium text-orange-600 text-xs hover:underline dark:text-orange-400"
          href="/habits"
        >
          {t.habits.all}
        </Link>
      </div>

      {/* Habits List or Compact Apple Empty Card */}
      {habits.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl bg-white px-5 py-6 text-center shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-600 ring-1 ring-orange-500/15 dark:bg-orange-500/15 dark:text-orange-400 dark:ring-orange-400/20">
            <IconFlame size={20} stroke={1.8} />
          </div>
          <p className="font-medium text-neutral-500 text-xs sm:text-sm dark:text-neutral-400">
            {t.habits.emptyTodayTitle}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {habits.map((habit) => (
            <HabitItem
              category={habit.categoryId ? categoryMap.get(habit.categoryId) : undefined}
              completedDateKeys={logsByHabit.get(habit.id) ?? new Set()}
              dateKey={dateKey}
              habit={habit}
              isTodayView={isTodaySelected}
              key={habit.id}
              mode="daily"
            />
          ))}
        </div>
      )}
    </section>
  );
}
