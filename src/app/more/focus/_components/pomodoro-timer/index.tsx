"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import {
  IconAdjustmentsHorizontal,
  IconCheck,
  IconChevronDown,
  IconCircleCheck,
  IconClock,
  IconCoin,
  IconMinus,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconRotate,
  IconSparkles,
  IconTarget,
  IconX,
} from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { Modal } from "@/components/modal";
import { SearchBar } from "@/components/search-bar";

import {
  completeFocusSession,
  FOCUS_COIN_REWARD,
  FOCUS_DURATIONS,
} from "@/features/focus/services/focus-service";
import type { FocusMode } from "@/features/focus/types";

import { toHtmlDateValue } from "@/lib/date-utils";
import { CUSTOM_NOTIFICATION_SOUND } from "@/lib/notifications";
import { cn } from "@/lib/utils";

import { db } from "@/db/database";

const STORAGE_FOCUS_DURATIONS_KEY = "foxtrack-focus-durations";

function readInitialDurations(): Record<FocusMode, number> {
  if (typeof window === "undefined") return { ...FOCUS_DURATIONS };
  try {
    const raw = localStorage.getItem(STORAGE_FOCUS_DURATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        focus: Math.max(1, Math.min(120, Number(parsed.focus) || FOCUS_DURATIONS.focus)),
        long_break: Math.max(
          1,
          Math.min(60, Number(parsed.long_break) || FOCUS_DURATIONS.long_break),
        ),
        short_break: Math.max(
          1,
          Math.min(30, Number(parsed.short_break) || FOCUS_DURATIONS.short_break),
        ),
      };
    }
  } catch {
    /* ignore */
  }
  return { ...FOCUS_DURATIONS };
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

interface PomodoroTimerProps {
  initialTaskId?: string | null;
}

export function PomodoroTimer({ initialTaskId = null }: PomodoroTimerProps) {
  const { language, t } = useTranslation();
  const isFa = language === "fa";

  const [durations, setDurations] = useState<Record<FocusMode, number>>(() =>
    readInitialDurations(),
  );
  const [mode, setMode] = useState<FocusMode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(() => readInitialDurations().focus * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(initialTaskId);
  const [isTaskSheetOpen, setIsTaskSheetOpen] = useState(false);
  const [isDurationSheetOpen, setIsDurationSheetOpen] = useState(false);
  const [taskSearch, setTaskSearch] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const completingRef = useRef(false);

  const [todayKey] = useState(() => toHtmlDateValue(Date.now()));
  const tasksInDb = useLiveQuery(() => db.tasks.toArray(), []);
  const tasks = useMemo(() => tasksInDb ?? [], [tasksInDb]);
  const todaySessions =
    useLiveQuery(() => db.focusSessions.where("dateKey").equals(todayKey).toArray(), [todayKey]) ??
    [];

  const activeTasks = useMemo(() => tasks.filter((item) => !item.completed), [tasks]);
  const filteredModalTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    if (!q) return activeTasks;
    return activeTasks.filter((item) => item.title.toLowerCase().includes(q));
  }, [activeTasks, taskSearch]);

  const selectedTask = useMemo(
    () => tasks.find((item) => item.id === selectedTaskId) ?? null,
    [tasks, selectedTaskId],
  );

  const todayFocusSessions = todaySessions.filter((s) => s.mode === "focus");
  const todayFocusMinutes = todayFocusSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const totalSeconds = durations[mode] * 60;
  const progress = totalSeconds > 0 ? (totalSeconds - secondsLeft) / totalSeconds : 0;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  useEffect(() => {
    if (secondsLeft !== 0 || !isRunning || completingRef.current) return;
    completingRef.current = true;
    setIsRunning(false);

    try {
      const audio = new Audio(`/sounds/${CUSTOM_NOTIFICATION_SOUND}`);
      void audio.play().catch(() => {});
    } catch {
      /* ignore */
    }

    void completeFocusSession({
      durationMinutes: durations[mode],
      mode,
      taskId: selectedTask?.id ?? null,
      taskTitle: selectedTask?.title,
    }).then(({ coinsEarned }) => {
      const msg =
        mode === "focus"
          ? isFa
            ? `جلسه تمرکز کامل شد! +${coinsEarned} فاکس‌کوین`
            : `Focus complete! +${coinsEarned} FoxCoins`
          : isFa
            ? "زمان استراحت تمام شد!"
            : "Break complete!";
      setFeedback(msg);
      setTimeout(() => setFeedback(null), 3500);
      setSecondsLeft(durations[mode] * 60);
      completingRef.current = false;
    });
  }, [secondsLeft, isRunning, mode, durations, selectedTask, isFa]);

  function handleSwitchMode(nextMode: FocusMode) {
    setIsRunning(false);
    setMode(nextMode);
    setSecondsLeft(durations[nextMode] * 60);
  }

  function handleReset() {
    setIsRunning(false);
    setSecondsLeft(durations[mode] * 60);
  }

  function handleUpdateDuration(targetMode: FocusMode, nextMinutes: number) {
    const clamped =
      targetMode === "focus"
        ? Math.max(1, Math.min(120, nextMinutes))
        : targetMode === "short_break"
          ? Math.max(1, Math.min(30, nextMinutes))
          : Math.max(1, Math.min(60, nextMinutes));
    const next = { ...durations, [targetMode]: clamped };
    setDurations(next);
    try {
      localStorage.setItem(STORAGE_FOCUS_DURATIONS_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    if (!isRunning && targetMode === mode) {
      setSecondsLeft(clamped * 60);
    }
  }

  async function handleCompleteNow() {
    if (completingRef.current) return;
    completingRef.current = true;
    setIsRunning(false);

    const elapsedMinutes = Math.max(
      1,
      Math.round((durations[mode] * 60 - secondsLeft) / 60) || durations[mode],
    );
    const { coinsEarned } = await completeFocusSession({
      durationMinutes: elapsedMinutes,
      mode,
      taskId: selectedTask?.id ?? null,
      taskTitle: selectedTask?.title,
    });
    setFeedback(
      mode === "focus"
        ? isFa
          ? `ثبت شد! +${coinsEarned} فاکس‌کوین`
          : `Logged! +${coinsEarned} FoxCoins`
        : isFa
          ? "استراحت ثبت شد!"
          : "Break logged!",
    );
    setTimeout(() => setFeedback(null), 3000);
    setSecondsLeft(durations[mode] * 60);
    completingRef.current = false;
  }

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);

  const modes: { key: FocusMode; label: string }[] = [
    { key: "focus", label: isFa ? "تمرکز" : "Focus" },
    { key: "short_break", label: isFa ? "استراحت کوتاه" : "Short Break" },
    { key: "long_break", label: isFa ? "استراحت طولانی" : "Long Break" },
  ];

  const ringStrokeClass =
    mode === "focus"
      ? "stroke-orange-500"
      : mode === "short_break"
        ? "stroke-emerald-500"
        : "stroke-sky-500";

  const playButtonClass =
    mode === "focus"
      ? "bg-orange-500 hover:bg-orange-600 shadow-orange-500/25"
      : mode === "short_break"
        ? "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/25"
        : "bg-sky-500 hover:bg-sky-600 shadow-sky-500/25";

  const cardAuraClass =
    mode === "focus"
      ? "from-orange-500/[0.07] via-amber-500/[0.03] to-white dark:from-orange-500/12 dark:via-amber-500/5 dark:to-neutral-900/90"
      : mode === "short_break"
        ? "from-emerald-500/[0.07] via-teal-500/[0.03] to-white dark:from-emerald-500/12 dark:via-teal-500/5 dark:to-neutral-900/90"
        : "from-sky-500/[0.07] via-blue-500/[0.03] to-white dark:from-sky-500/12 dark:via-blue-500/5 dark:to-neutral-900/90";

  return (
    <div className="space-y-4">
      {/* Mode Segmented Control + Local Duration Settings Button */}
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-neutral-200/70 p-1 dark:bg-neutral-800/80">
          {modes.map((item) => {
            const isActive = mode === item.key;
            return (
              <button
                aria-pressed={isActive}
                key={item.key}
                type="button"
                className={cn(
                  "flex min-h-10 items-center justify-center rounded-lg px-2 py-1.5 font-medium text-xs transition-all active:scale-[0.98]",
                  isActive
                    ? "bg-white text-neutral-900 shadow-xs ring-1 ring-black/5 dark:bg-neutral-700/90 dark:text-white dark:ring-white/10"
                    : "text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-200",
                )}
                onClick={() => handleSwitchMode(item.key)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          aria-label={isFa ? "تنظیم زمان پومودورو" : "Timer durations"}
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-600 shadow-2xs ring-1 ring-black/[0.05] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-neutral-900/80 dark:text-neutral-300 dark:ring-white/[0.08] dark:hover:bg-neutral-800"
          type="button"
          onClick={() => setIsDurationSheetOpen(true)}
        >
          <IconAdjustmentsHorizontal size={19} stroke={1.9} />
        </button>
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

      {/* Linked Task Selector Card */}
      <div className="relative">
        <button
          type="button"
          className={cn(
            "flex min-h-11 w-full items-center justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-start shadow-2xs transition-colors active:scale-[0.99]",
            selectedTask
              ? "bg-orange-500/10 text-orange-700 ring-1 ring-orange-500/20 dark:bg-orange-500/15 dark:text-orange-300"
              : "bg-white text-neutral-600 dark:bg-neutral-900/80 dark:text-neutral-300",
            selectedTask && "pe-11",
          )}
          onClick={() => {
            setTaskSearch("");
            setIsTaskSheetOpen(true);
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <IconTarget
              className={selectedTask ? "shrink-0 text-orange-500" : "shrink-0 text-neutral-400"}
              size={18}
              stroke={1.9}
            />
            <span className="truncate font-medium text-xs sm:text-sm">
              {selectedTask
                ? selectedTask.title
                : isFa
                  ? "اتصال به یک تسک (اختیاری)"
                  : "Link a task (optional)"}
            </span>
          </div>
          {!selectedTask && <IconChevronDown className="shrink-0 text-neutral-400" size={16} />}
        </button>

        {selectedTask && (
          <button
            aria-label={t.common.close}
            className="absolute end-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-orange-500/20 text-orange-600 transition-colors after:absolute after:-inset-2.5 after:content-[''] hover:bg-orange-500/30 dark:text-orange-300"
            type="button"
            onClick={() => setSelectedTaskId(null)}
          >
            <IconX size={13} stroke={2.4} />
          </button>
        )}
      </div>

      {/* Apple Watch-style Circular Timer Ring */}
      <section
        className={cn(
          "flex flex-col items-center justify-center rounded-2xl bg-gradient-to-b py-7 shadow-2xs",
          cardAuraClass,
        )}
      >
        <div className="relative flex h-60 w-60 items-center justify-center">
          <svg className="h-60 w-60 -rotate-90 transform" viewBox="0 0 240 240">
            <circle
              className="stroke-neutral-200/70 dark:stroke-neutral-800"
              cx="120"
              cy="120"
              fill="transparent"
              r={radius}
              strokeWidth="12"
            />
            <circle
              className={cn(ringStrokeClass, "transition-all duration-500 ease-out")}
              cx="120"
              cy="120"
              fill="transparent"
              r={radius}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              strokeWidth="12"
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className="font-bold text-5xl text-neutral-900 tracking-tight tabular-nums dark:text-neutral-100"
              dir="ltr"
            >
              {formatClock(secondsLeft)}
            </span>
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-3 py-0.5 font-medium text-[11px] text-neutral-600 shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-800/90 dark:text-neutral-300">
              {mode === "focus" ? (
                <>
                  <IconCoin className="text-amber-500" size={12} stroke={2.2} />
                  <span>+{FOCUS_COIN_REWARD}</span>
                </>
              ) : (
                <span>{modes.find((m) => m.key === mode)?.label}</span>
              )}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="mt-6 flex items-center justify-center gap-5">
          <button
            aria-label={isFa ? "بازنشانی" : "Reset"}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-neutral-600 shadow-2xs ring-1 ring-black/[0.05] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-white/[0.08] dark:hover:bg-neutral-700"
            type="button"
            onClick={handleReset}
          >
            <IconRotate size={20} stroke={1.9} />
          </button>

          <button
            aria-label={isRunning ? (isFa ? "توقف" : "Pause") : isFa ? "شروع" : "Start"}
            type="button"
            className={cn(
              "flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition-all active:scale-95",
              playButtonClass,
            )}
            onClick={() => setIsRunning((prev) => !prev)}
          >
            {isRunning ? (
              <IconPlayerPause size={26} stroke={2.2} />
            ) : (
              <IconPlayerPlay className="ms-0.5" size={26} stroke={2.2} />
            )}
          </button>

          <button
            aria-label={isFa ? "ثبت پایان" : "Finish session"}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-neutral-600 shadow-2xs ring-1 ring-black/[0.05] transition-all hover:bg-neutral-50 active:scale-95 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-white/[0.08] dark:hover:bg-neutral-700"
            type="button"
            onClick={() => void handleCompleteNow()}
          >
            <IconCheck size={20} stroke={2} />
          </button>
        </div>
      </section>

      {/* Today Focus Stats */}
      <div className="grid grid-cols-2 gap-2.5 tabular-nums">
        <div className="rounded-2xl bg-white p-3.5 shadow-2xs dark:bg-neutral-900/80">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
            <IconClock size={14} stroke={1.9} />
            <span>{isFa ? "تمرکز امروز" : "Today's Focus"}</span>
          </div>
          <p className="mt-1 font-bold text-lg text-neutral-900 dark:text-neutral-100">
            {todayFocusMinutes} {isFa ? "دقیقه" : "min"}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-3.5 shadow-2xs dark:bg-neutral-900/80">
          <div className="flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
            <IconCircleCheck size={14} stroke={1.9} />
            <span>{isFa ? "جلسات تکمیل‌شده" : "Sessions Today"}</span>
          </div>
          <p className="mt-1 font-bold text-lg text-neutral-900 dark:text-neutral-100">
            {todayFocusSessions.length}{" "}
            {isFa ? "جلسه" : todayFocusSessions.length === 1 ? "session" : "sessions"}
          </p>
        </div>
      </div>

      {/* Task Picker Modal Sheet with Search */}
      <Modal
        isOpen={isTaskSheetOpen}
        maxWidth="sm"
        title={isFa ? "انتخاب تسک برای تمرکز" : "Select Task to Focus"}
        onClose={() => setIsTaskSheetOpen(false)}
      >
        <div className="space-y-3 pt-1">
          <SearchBar
            placeholder={isFa ? "جستجو در تسک‌ها..." : "Search tasks..."}
            value={taskSearch}
            onChange={setTaskSearch}
          />

          <div className="max-h-64 space-y-1.5 overflow-y-auto py-0.5">
            {filteredModalTasks.length === 0 ? (
              <p className="py-6 text-center text-neutral-500 text-xs dark:text-neutral-400">
                {isFa ? "تسکی پیدا نشد." : "No matching tasks."}
              </p>
            ) : (
              filteredModalTasks.map((task) => {
                const isSelected = task.id === selectedTaskId;
                return (
                  <button
                    key={task.id}
                    type="button"
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-start text-xs transition-colors active:scale-[0.99]",
                      isSelected
                        ? "bg-orange-500/12 font-semibold text-orange-600 dark:bg-orange-500/15 dark:text-orange-400"
                        : "bg-neutral-100/75 text-neutral-800 hover:bg-neutral-200/60 dark:bg-neutral-800/70 dark:text-neutral-200 dark:hover:bg-neutral-800",
                    )}
                    onClick={() => {
                      setSelectedTaskId(task.id);
                      setIsTaskSheetOpen(false);
                    }}
                  >
                    <span className="truncate">{task.title}</span>
                    {isSelected && <IconCheck className="shrink-0" size={16} stroke={2.2} />}
                  </button>
                );
              })
            )}
          </div>

          <button
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-neutral-100 px-3 py-2.5 font-medium text-neutral-700 text-xs transition-colors hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            type="button"
            onClick={() => setIsTaskSheetOpen(false)}
          >
            {t.common.close}
          </button>
        </div>
      </Modal>

      {/* Local Pomodoro Duration Settings Modal */}
      <Modal
        isOpen={isDurationSheetOpen}
        maxWidth="sm"
        title={isFa ? "مدت زمان پومودورو" : "Timer Durations"}
        onClose={() => setIsDurationSheetOpen(false)}
      >
        <div className="space-y-3 pt-1">
          {modes.map((item) => (
            <div
              className="flex items-center justify-between gap-3 rounded-2xl bg-neutral-100/75 px-3.5 py-2.5 dark:bg-neutral-800/60"
              key={item.key}
            >
              <span className="font-medium text-neutral-800 text-xs dark:text-neutral-200">
                {item.label}
              </span>
              <div className="flex items-center gap-2 tabular-nums">
                <button
                  aria-label={`Decrease ${item.label}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-700 shadow-2xs active:scale-95 dark:bg-neutral-700 dark:text-neutral-200"
                  type="button"
                  onClick={() => handleUpdateDuration(item.key, durations[item.key] - 5)}
                >
                  <IconMinus size={15} stroke={2.2} />
                </button>
                <span className="min-w-12 text-center font-bold text-neutral-900 text-xs dark:text-neutral-100">
                  {durations[item.key]} {isFa ? "د" : "m"}
                </span>
                <button
                  aria-label={`Increase ${item.label}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-neutral-700 shadow-2xs active:scale-95 dark:bg-neutral-700 dark:text-neutral-200"
                  type="button"
                  onClick={() => handleUpdateDuration(item.key, durations[item.key] + 5)}
                >
                  <IconPlus size={15} stroke={2.2} />
                </button>
              </div>
            </div>
          ))}

          <button
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-orange-500 px-3 py-2.5 font-semibold text-white text-xs shadow-xs transition-colors hover:bg-orange-600 active:scale-[0.98]"
            type="button"
            onClick={() => setIsDurationSheetOpen(false)}
          >
            {t.common.confirm}
          </button>
        </div>
      </Modal>
    </div>
  );
}
