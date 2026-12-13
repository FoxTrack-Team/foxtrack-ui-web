"use client";

import { type MouseEvent, type TouchEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import {
  IconAlertCircle,
  IconCalendar,
  IconChecklist,
  IconChevronLeft,
  IconChevronRight,
  IconFlag,
  IconNotes,
  IconRepeat,
  IconTrash,
} from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { CategoryIcon } from "@/features/categories/components/category-icon";
import { getCategoryColor } from "@/features/categories/constants";
import { taskRepository } from "@/features/tasks/services/dexie-task-repository";
import { Task, TaskPriority } from "@/features/tasks/types";

import { useDirection } from "@/hooks/use-direction";

import { formatFriendlyDate, isTaskOverdue, toHtmlDateValue } from "@/lib/date-utils";
import { cn } from "@/lib/utils";

import { db } from "@/db/database";

interface TaskItemProps {
  task: Task;
}

const PRIORITY_BADGE_COLORS: Record<TaskPriority, string> = {
  high: "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400",
  low: "bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400",
  medium: "bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400",
};

export function TaskItem({ task }: TaskItemProps) {
  const router = useRouter();
  const { language, t } = useTranslation();
  const { isRtl } = useDirection();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [subtasksExpanded, setSubtasksExpanded] = useState(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const isSwipingRef = useRef(false);
  const ChevronIcon = isRtl ? IconChevronLeft : IconChevronRight;

  useEffect(() => {
    if (!confirmingDelete) return;
    const timer = setTimeout(() => setConfirmingDelete(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmingDelete]);

  useEffect(() => {
    if (!confirmingUndo) return;
    const timer = setTimeout(() => setConfirmingUndo(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmingUndo]);

  const category = useLiveQuery(
    () => (task.categoryId ? db.categories.get(task.categoryId) : undefined),
    [task.categoryId],
  );
  const colorDetails = category ? getCategoryColor(category.color) : null;

  const taskList = useLiveQuery(
    () => (task.listId ? db.taskLists.get(task.listId) : undefined),
    [task.listId],
  );
  const listColorDetails = taskList ? getCategoryColor(taskList.color) : null;

  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));
  const isOverdue = isTaskOverdue(task.dueDate, task.completed);
  const isDueToday =
    !task.completed && task.dueDate !== null && toHtmlDateValue(task.dueDate) === todayKey;
  const priorityLabel =
    task.priority === "high"
      ? t.tasks.priorityHigh
      : task.priority === "medium"
        ? t.tasks.priorityMed
        : t.tasks.priorityLow;

  async function handleToggleComplete() {
    if (task.completed && !confirmingUndo) {
      setConfirmingUndo(true);
      return;
    }
    try {
      await taskRepository.toggleComplete(task.id);
    } catch (err) {
      console.error("Failed to toggle completion", err);
    } finally {
      setConfirmingUndo(false);
    }
  }

  async function handleDelete(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      return;
    }
    try {
      await taskRepository.delete(task.id);
    } catch (err) {
      console.error("Failed to delete task", err);
    } finally {
      setConfirmingDelete(false);
    }
  }

  function handleNavigateEdit(e?: MouseEvent) {
    if (e) e.stopPropagation();
    if (swipeOffset !== 0) {
      setSwipeOffset(0);
      return;
    }
    router.push(`/tasks/edit?id=${task.id}`);
  }

  function handleTouchStart(e: TouchEvent<HTMLDivElement>) {
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    isSwipingRef.current = false;
  }

  function handleTouchMove(e: TouchEvent<HTMLDivElement>) {
    if (!touchStartRef.current) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (!isSwipingRef.current && Math.abs(dy) > Math.abs(dx)) {
      touchStartRef.current = null;
      return;
    }
    if (Math.abs(dx) > 8) isSwipingRef.current = true;
    // Trailing swipe: left in LTR (dx < 0), right in RTL (dx > 0)
    const directionalDx = isRtl ? -dx : dx;
    if (directionalDx < 0) {
      setSwipeOffset(Math.max(directionalDx, -80));
    } else if (swipeOffset < 0) {
      setSwipeOffset(Math.min(0, -72 + directionalDx));
    }
  }

  function handleTouchEnd() {
    touchStartRef.current = null;
    setSwipeOffset((prev) => (prev <= -44 ? -72 : 0));
  }

  async function handleSwipeDelete(e: MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();
    try {
      await taskRepository.delete(task.id);
    } catch (err) {
      console.error("Failed to delete task", err);
    }
  }

  return (
    <div className="relative mb-1.5 overflow-hidden rounded-2xl">
      {/* Revealed Swipe-to-Delete Action (Mobile iOS style) */}
      {swipeOffset < 0 && (
        <div className="absolute inset-y-0 end-0 flex items-center pe-1 sm:hidden">
          <button
            aria-label={t.common.delete}
            className="flex h-full min-w-[64px] items-center justify-center rounded-xl bg-red-500 text-white active:bg-red-600"
            type="button"
            onClick={handleSwipeDelete}
          >
            <IconTrash size={18} stroke={2} />
          </button>
        </div>
      )}

      <div
        className={cn(
          "group relative flex cursor-pointer items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 shadow-2xs ring-1 ring-black/[0.04] transition-transform duration-150 dark:ring-white/[0.06]",
          task.completed
            ? "bg-white/60 active:bg-white/80 dark:bg-neutral-900/35 dark:active:bg-neutral-900/50"
            : "bg-white hover:bg-neutral-50/70 active:bg-neutral-50 dark:bg-neutral-900/80 dark:hover:bg-neutral-900 dark:active:bg-neutral-800/70",
        )}
        style={
          swipeOffset !== 0
            ? { transform: `translateX(${isRtl ? -swipeOffset : swipeOffset}px)` }
            : undefined
        }
        onClick={handleNavigateEdit}
        onTouchEnd={handleTouchEnd}
        onTouchMove={handleTouchMove}
        onTouchStart={handleTouchStart}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
            <Checkbox
              aria-label={task.completed ? t.tasks.markActive : t.tasks.markCompleted}
              checked={task.completed}
              className={cn(
                confirmingUndo &&
                  "ring-2 ring-red-500/20 data-[state=checked]:border-red-500 data-[state=checked]:bg-red-500",
              )}
              onBlur={() => setConfirmingUndo(false)}
              onCheckedChange={handleToggleComplete}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p
                className={cn(
                  "min-w-0 flex-1 break-words pt-0.5 font-medium text-[15px] leading-snug transition-all [unicode-bidi:plaintext] sm:text-sm",
                  task.completed
                    ? "text-neutral-400 line-through dark:text-neutral-500"
                    : "text-neutral-800 dark:text-neutral-100",
                )}
              >
                {task.title}
              </p>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span
                aria-label={priorityLabel}
                title={priorityLabel}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[11px]",
                  PRIORITY_BADGE_COLORS[task.priority],
                  task.completed && "opacity-50",
                )}
              >
                <IconFlag size={11} stroke={2.1} />
                <span>{priorityLabel}</span>
              </span>

              {Boolean(task.description?.trim()) && (
                <span
                  aria-label={t.tasks.description}
                  title={t.tasks.description}
                  className={cn(
                    "inline-flex items-center rounded-md bg-neutral-100 px-1.5 py-0.5 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400",
                    task.completed && "opacity-50",
                  )}
                >
                  <IconNotes size={12} stroke={1.9} />
                </span>
              )}

              {task.dueDate && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[11px]",
                    isOverdue
                      ? "bg-rose-500/10 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400"
                      : isDueToday
                        ? "bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400"
                        : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300",
                    task.completed && "opacity-60",
                  )}
                >
                  {isOverdue ? (
                    <IconAlertCircle size={11} stroke={2.1} />
                  ) : (
                    <IconCalendar size={11} stroke={2} />
                  )}
                  <span>{formatFriendlyDate(task.dueDate, language)}</span>
                  {task.dueTime && <span className="tabular-nums">· {task.dueTime}</span>}
                  {isOverdue && <span className="font-semibold">({t.tasks.overdue})</span>}
                </span>
              )}

              {taskList && listColorDetails && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-medium text-[11px]",
                    listColorDetails.badgeClass,
                  )}
                >
                  <CategoryIcon iconId={taskList.icon} size={11} stroke={2.2} />
                  <span>{taskList.name}</span>
                </span>
              )}

              {category && colorDetails && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-[11px]",
                    colorDetails.badgeClass,
                  )}
                >
                  <CategoryIcon iconId={category.icon} size={11} stroke={2.2} />
                  <span>{category.name}</span>
                </span>
              )}

              {task.recurrence && (
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 font-medium text-[11px] text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
                    task.completed && "opacity-50",
                  )}
                >
                  <IconRepeat size={11} stroke={2.1} />
                  <span>
                    {task.recurrence.frequency === "daily"
                      ? t.tasks.repeatDaily
                      : task.recurrence.frequency === "weekly"
                        ? t.tasks.repeatWeekly
                        : task.recurrence.frequency === "monthly"
                          ? t.tasks.repeatMonthly
                          : t.tasks.repeatYearly}
                    {task.recurrence.interval > 1 ? ` ×${task.recurrence.interval}` : ""}
                  </span>
                </span>
              )}

              {task.subtasks && task.subtasks.length > 0 && (
                <button
                  type="button"
                  className={cn(
                    "inline-flex items-center gap-1 rounded-md bg-neutral-100 px-1.5 py-0.5 font-medium text-[11px] text-neutral-600 transition-colors hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700",
                    task.completed && "opacity-50",
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSubtasksExpanded((prev) => !prev);
                  }}
                >
                  <IconChecklist size={11} stroke={2.1} />
                  <span className="tabular-nums">
                    {task.subtasks.filter((s) => s.completed).length}/{task.subtasks.length}
                  </span>
                </button>
              )}
            </div>

            {subtasksExpanded && task.subtasks && task.subtasks.length > 0 && (
              <ul
                className="mt-2.5 space-y-1.5 border-neutral-100 border-t pt-2 dark:border-neutral-800"
                onClick={(e) => e.stopPropagation()}
              >
                {task.subtasks.map((subtask) => (
                  <li className="flex items-center gap-2" key={subtask.id}>
                    <Checkbox
                      checked={subtask.completed}
                      className="h-4 w-4 rounded-full"
                      onCheckedChange={() => void taskRepository.toggleSubtask(task.id, subtask.id)}
                    />
                    <span
                      className={cn(
                        "min-w-0 flex-1 break-words text-xs",
                        subtask.completed
                          ? "text-neutral-400 line-through dark:text-neutral-500"
                          : "text-neutral-700 dark:text-neutral-300",
                      )}
                    >
                      {subtask.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="-me-1 flex shrink-0 items-center">
          <ChevronIcon
            stroke={2}
            className={cn(
              "h-4 w-4 text-neutral-400/70 dark:text-neutral-500/70",
              "sm:group-hover:hidden",
              confirmingDelete && "sm:hidden",
            )}
          />
          <Button
            aria-label={t.tasks.deleteTask}
            aria-pressed={confirmingDelete}
            size="icon"
            title={confirmingDelete ? t.tasks.deleteConfirm : t.tasks.deleteTask}
            type="button"
            variant="ghost"
            className={cn(
              "relative hidden h-9 w-9 rounded-lg transition-all after:absolute after:-inset-1 after:content-[''] sm:flex",
              confirmingDelete
                ? "bg-red-500 text-white opacity-100 hover:bg-red-600 hover:text-white dark:bg-red-600 dark:text-white dark:hover:bg-red-500"
                : "text-neutral-500 opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 dark:text-neutral-400 dark:hover:bg-red-950/40 dark:hover:text-red-400",
            )}
            onBlur={() => setConfirmingDelete(false)}
            onClick={handleDelete}
          >
            <IconTrash size={15} stroke={1.75} />
          </Button>
        </div>
      </div>
    </div>
  );
}
