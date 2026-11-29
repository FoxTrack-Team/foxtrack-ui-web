"use client";

import { useMemo, useState } from "react";

import { IconAlertCircle, IconCalendar, IconCircleCheck, IconFlag } from "@tabler/icons-react";

import { useTranslation } from "@/providers/settings-provider";

import { SearchBar } from "@/components/search-bar";
import { TaskFab } from "@/components/task-fab";
import { TaskFilters } from "@/components/task-filters";
import { TaskList } from "@/components/task-list";

import { useTasks } from "@/features/tasks/hooks/use-tasks";
import { TaskFilter } from "@/features/tasks/types";

import { isTaskOverdue, toHtmlDateValue } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

export default function TasksPage() {
  const { language, t } = useTranslation();
  const isFa = language === "fa";
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));
  const { counts, isLoading, tasks } = useTasks(filter);
  const { tasks: allTasks } = useTasks("all");

  const { highPriorityCount, overdueCount, todayCount } = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let highPriority = 0;
    for (const task of allTasks) {
      if (task.completed) continue;
      if (task.priority === "high") highPriority += 1;
      if (isTaskOverdue(task.dueDate, false)) {
        overdue += 1;
      } else if (task.dueDate !== null && toHtmlDateValue(task.dueDate) === todayKey) {
        today += 1;
      }
    }
    return { highPriorityCount: highPriority, overdueCount: overdue, todayCount: today };
  }, [allTasks, todayKey]);

  const completionPct = counts.all > 0 ? Math.round((counts.completed / counts.all) * 100) : 0;

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(q) ||
        Boolean(task.description?.toLowerCase().includes(q)),
    );
  }, [tasks, searchQuery]);

  return (
    <div className="space-y-3">
      <h1 className="font-bold text-neutral-900 text-xl tracking-tight dark:text-neutral-100">
        {t.bottomNav.tasks}
      </h1>

      {counts.all > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-black/[0.05] dark:bg-neutral-900/90 dark:ring-white/8">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sky-500/12 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
              <IconCalendar size={15} stroke={2.1} />
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {todayCount}
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {isFa ? "امروز" : "Today"}
              </span>
            </div>
          </div>

          <div
            className={cn(
              "flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 dark:bg-neutral-900/90",
              overdueCount > 0
                ? "ring-rose-500/25 dark:ring-rose-500/25"
                : "ring-black/[0.05] dark:ring-white/8",
            )}
          >
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full",
                overdueCount > 0
                  ? "bg-rose-500/12 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                  : "bg-amber-500/12 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
              )}
            >
              {overdueCount > 0 ? (
                <IconAlertCircle size={15} stroke={2.1} />
              ) : (
                <IconFlag size={15} stroke={2.1} />
              )}
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {overdueCount > 0 ? overdueCount : highPriorityCount}
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {overdueCount > 0 ? t.tasks.overdue : t.tasks.priorityHigh}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-1.5 rounded-2xl bg-white p-3 shadow-2xs ring-1 ring-black/[0.05] dark:bg-neutral-900/90 dark:ring-white/8">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <IconCircleCheck size={15} stroke={2.1} />
            </span>
            <div className="flex w-full items-baseline justify-between gap-1">
              <span className="font-bold text-lg text-neutral-900 tabular-nums leading-none dark:text-neutral-100">
                {completionPct}%
              </span>
              <span className="truncate font-medium text-[11px] text-neutral-500 dark:text-neutral-400">
                {isFa ? "پیشرفت" : "Progress"}
              </span>
            </div>
          </div>
        </div>
      )}

      <SearchBar
        placeholder={isFa ? "جستجو در تسک‌ها..." : "Search tasks..."}
        value={searchQuery}
        onChange={setSearchQuery}
      />
      <TaskFilters counts={counts} currentFilter={filter} onFilterChange={setFilter} />
      <TaskList filter={filter} isLoading={isLoading} tasks={filteredTasks} />
      <TaskFab />
    </div>
  );
}
