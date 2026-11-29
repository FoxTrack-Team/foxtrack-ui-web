"use client";

import { useMemo, useState } from "react";

import { useTranslation } from "@/providers/settings-provider";

import { EmptyState } from "@/components/empty-state";
import { TaskItem } from "@/components/task-item";

import { Task, TaskFilter } from "@/features/tasks/types";

import { isTaskOverdue, toHtmlDateValue } from "@/lib/date-utils";

interface TaskListProps {
  filter: TaskFilter;
  isLoading: boolean;
  tasks: Task[];
}

export function TaskList({ tasks, isLoading, filter }: TaskListProps) {
  const { language, t } = useTranslation();
  const isFa = language === "fa";
  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));

  const groups = useMemo(() => {
    const overdue: Task[] = [];
    const today: Task[] = [];
    const upcoming: Task[] = [];
    const completed: Task[] = [];

    for (const task of tasks) {
      if (task.completed) {
        completed.push(task);
      } else if (isTaskOverdue(task.dueDate, false)) {
        overdue.push(task);
      } else if (task.dueDate !== null && toHtmlDateValue(task.dueDate) === todayKey) {
        today.push(task);
      } else {
        upcoming.push(task);
      }
    }

    return [
      {
        dotClass: "bg-rose-500",
        items: overdue,
        key: "overdue",
        label: t.tasks.overdue,
      },
      {
        dotClass: "bg-orange-500",
        items: today,
        key: "today",
        label: isFa ? "امروز" : "Today",
      },
      {
        dotClass: "bg-sky-500",
        items: upcoming,
        key: "upcoming",
        label: isFa ? "برنامه‌ریزی و بدون تاریخ" : "Scheduled & Anytime",
      },
      {
        dotClass: "bg-emerald-500",
        items: completed,
        key: "completed",
        label: t.tasks.completed,
      },
    ].filter((g) => g.items.length > 0);
  }, [isFa, t.tasks.completed, t.tasks.overdue, tasks, todayKey]);

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-2.5">
        {[1, 2, 3].map((i) => (
          <div
            className="h-16 rounded-2xl border border-neutral-200/50 bg-neutral-200/70 dark:border-neutral-800 dark:bg-neutral-800/60"
            key={i}
          />
        ))}
      </div>
    );
  }

  if (tasks.length === 0) {
    return <EmptyState filter={filter} />;
  }

  const showGroupHeaders = groups.length > 1;

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <section key={group.key}>
          {showGroupHeaders && (
            <div className="mb-1.5 flex items-center justify-between px-1">
              <div className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${group.dotClass}`} />
                <h2 className="font-semibold text-[11px] text-neutral-500 uppercase tracking-wider dark:text-neutral-400">
                  {group.label}
                </h2>
              </div>
              <span className="font-medium text-[11px] text-neutral-400 tabular-nums dark:text-neutral-500">
                {group.items.length}
              </span>
            </div>
          )}
          <div className="space-y-2">
            {group.items.map((task) => (
              <TaskItem key={task.id} task={task} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
