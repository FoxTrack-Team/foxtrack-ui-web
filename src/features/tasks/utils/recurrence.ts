import { addDays, addMonths, addWeeks, addYears, endOfDay } from "date-fns";

import type { TaskRecurrence } from "@/features/tasks/types";

/**
 * Computes the next due date (normalized to end-of-day in local time)
 * from a task's current due date (or today if unset) and its recurrence rule.
 */
export function computeNextDueDate(
  currentDueDate: number | null,
  recurrence: TaskRecurrence,
  nowMs: number = Date.now(),
): number {
  const baseDate = new Date(currentDueDate ?? nowMs);
  const interval = Math.max(1, recurrence.interval || 1);

  let nextDate: Date;
  switch (recurrence.frequency) {
    case "daily":
      nextDate = addDays(baseDate, interval);
      break;
    case "weekly":
      nextDate = addWeeks(baseDate, interval);
      break;
    case "monthly":
      nextDate = addMonths(baseDate, interval);
      break;
    case "yearly":
      nextDate = addYears(baseDate, interval);
      break;
  }

  return endOfDay(nextDate).getTime();
}
