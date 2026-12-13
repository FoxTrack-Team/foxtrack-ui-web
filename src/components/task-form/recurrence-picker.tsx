"use client";

import { IconMinus, IconPlus, IconRepeat } from "@tabler/icons-react";

import { useTranslation } from "@/providers/settings-provider";

import type { TaskRecurrence, TaskRecurrenceFrequency } from "@/features/tasks/types";

import { cn } from "@/lib/utils";

interface RecurrencePickerProps {
  onChange: (value: TaskRecurrence | null) => void;
  value: TaskRecurrence | null;
}

export function RecurrencePicker({ onChange, value }: RecurrencePickerProps) {
  const { t } = useTranslation();

  const options: { label: string; value: TaskRecurrenceFrequency | null }[] = [
    { label: t.tasks.repeatNone, value: null },
    { label: t.tasks.repeatDaily, value: "daily" },
    { label: t.tasks.repeatWeekly, value: "weekly" },
    { label: t.tasks.repeatMonthly, value: "monthly" },
    { label: t.tasks.repeatYearly, value: "yearly" },
  ];

  const unitLabel = value
    ? value.frequency === "daily"
      ? t.tasks.repeatUnitDays
      : value.frequency === "weekly"
        ? t.tasks.repeatUnitWeeks
        : value.frequency === "monthly"
          ? t.tasks.repeatUnitMonths
          : t.tasks.repeatUnitYears
    : "";

  return (
    <div className="space-y-2.5 rounded-2xl bg-neutral-100/70 p-3 dark:bg-neutral-800/40">
      <div className="flex items-center gap-1.5">
        <IconRepeat className="text-neutral-500 dark:text-neutral-400" size={15} stroke={2} />
        <span className="font-medium text-neutral-700 text-xs dark:text-neutral-300">
          {t.tasks.repeatLabel}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const isSelected = (value?.frequency ?? null) === opt.value;
          return (
            <button
              key={opt.value ?? "none"}
              type="button"
              className={cn(
                "rounded-xl px-2.5 py-1.5 font-medium text-[11px] transition-colors",
                isSelected
                  ? "bg-orange-500 text-white shadow-2xs"
                  : "bg-white text-neutral-600 hover:bg-neutral-200/70 dark:bg-neutral-900/80 dark:text-neutral-300 dark:hover:bg-neutral-800",
              )}
              onClick={() =>
                onChange(
                  opt.value ? { frequency: opt.value, interval: value?.interval ?? 1 } : null,
                )
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {value ? (
        <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 shadow-2xs dark:bg-neutral-900/80">
          <span className="text-neutral-600 text-xs dark:text-neutral-300">
            {t.tasks.repeatEvery} {value.interval} {unitLabel}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              aria-label="-"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 hover:bg-neutral-200 disabled:opacity-40 dark:bg-neutral-800 dark:text-neutral-200"
              disabled={value.interval <= 1}
              type="button"
              onClick={() => onChange({ ...value, interval: Math.max(1, value.interval - 1) })}
            >
              <IconMinus size={13} stroke={2.2} />
            </button>
            <button
              aria-label="+"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
              type="button"
              onClick={() => onChange({ ...value, interval: Math.min(365, value.interval + 1) })}
            >
              <IconPlus size={13} stroke={2.2} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
