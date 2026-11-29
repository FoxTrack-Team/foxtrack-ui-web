"use client";

import { useState } from "react";

import { IconAlertTriangle, IconCoin, IconTrash } from "@tabler/icons-react";
import { useLiveQuery } from "dexie-react-hooks";

import { useTranslation } from "@/providers/settings-provider";

import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { REWARD_ICONS, RewardIcon } from "@/features/rewards/components/reward-icon";
import { estimateDailyCoins } from "@/features/rewards/services/gamification";

import { cn } from "@/lib/utils";

import { db } from "@/db/database";

const PRICE_PRESETS = [50, 150, 400, 1000] as const;

export interface RewardFormValues {
  cost: number;
  icon: string;
  title: string;
}

interface RewardFormProps {
  initialValues?: Partial<RewardFormValues>;
  isEdit?: boolean;
  onCancel: () => void;
  onDelete?: () => Promise<void>;
  onSubmit: (values: RewardFormValues) => Promise<void>;
}

export function RewardForm({
  initialValues,
  isEdit = false,
  onCancel,
  onDelete,
  onSubmit,
}: RewardFormProps) {
  const { language, t } = useTranslation();
  const isFa = language === "fa";

  const habits = useLiveQuery(() => db.habits.toArray(), []) ?? [];
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [icon, setIcon] = useState(initialValues?.icon ?? "gift");
  const [cost, setCost] = useState(String(initialValues?.cost ?? 100));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const activeHabitsCount = habits.filter((h) => !h.archived).length;
  const dailyEstimate = estimateDailyCoins(activeHabitsCount);
  const parsedCost = Math.max(5, Number(cost) || 50);
  const estimatedDays = Math.max(0.5, Math.round((parsedCost / dailyEstimate) * 10) / 10);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onSubmit({
        cost: parsedCost,
        icon,
        title: title.trim(),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!onDelete) return;
    setIsSubmitting(true);
    try {
      await onDelete();
    } finally {
      setIsSubmitting(false);
      setIsDeleteModalOpen(false);
    }
  }

  return (
    <>
      {/* Live Apple-style Preview Card */}
      <div className="rounded-2xl bg-gradient-to-br from-amber-500/12 via-orange-500/6 to-white p-3.5 shadow-2xs ring-1 ring-orange-500/15 dark:from-amber-500/15 dark:via-orange-500/8 dark:to-neutral-900/90 dark:ring-orange-500/20">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-xs">
              <RewardIcon iconId={icon} size={20} stroke={2} />
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold text-neutral-900 text-sm dark:text-neutral-100">
                {title.trim() || (isFa ? "عنوان پاداش شما" : "Your Reward Title")}
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
                {isFa ? `معادل ~${estimatedDays} روز تلاش` : `~${estimatedDays} days of effort`}
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-500 px-3 py-1.5 font-semibold text-white text-xs tabular-nums shadow-2xs">
            <IconCoin size={14} stroke={2.1} />
            <span>{parsedCost}</span>
          </span>
        </div>
      </div>

      <form
        className="space-y-3.5 rounded-2xl bg-white p-4 pb-5 shadow-2xs dark:bg-neutral-900/80"
        onSubmit={handleSubmit}
      >
        {/* Icon Picker */}
        <div>
          <label className="mb-2 block font-medium text-neutral-700 text-xs dark:text-neutral-300">
            {isFa ? "آیکون جایزه" : "Reward Icon"}
          </label>
          <div className="grid grid-cols-6 gap-2">
            {REWARD_ICONS.map((item) => {
              const isSelected = icon === item.id;
              return (
                <button
                  aria-label={item.id}
                  aria-pressed={isSelected}
                  key={item.id}
                  type="button"
                  className={cn(
                    "flex h-11 w-full items-center justify-center rounded-full transition-all active:scale-95",
                    isSelected
                      ? "bg-orange-500 text-white shadow-xs"
                      : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200/70 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700",
                  )}
                  onClick={() => setIcon(item.id)}
                >
                  <RewardIcon iconId={item.id} size={20} stroke={1.9} />
                </button>
              );
            })}
          </div>
        </div>

        {/* Title */}
        <div>
          <label className="mb-1.5 block font-medium text-neutral-700 text-xs dark:text-neutral-300">
            {isFa ? "عنوان پاداش" : "Reward Title"}
          </label>
          <Input
            autoFocus={!isEdit}
            className="h-11 rounded-xl"
            placeholder={isFa ? "مثلاً: ۱ ساعت فیلم دیدن" : "e.g. 1 hour movie"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {/* Cost */}
        <div>
          <label className="mb-1.5 block font-medium text-neutral-700 text-xs dark:text-neutral-300">
            {isFa ? "قیمت (سکه)" : "Cost (FoxCoins)"}
          </label>
          <Input
            className="h-11 rounded-xl tabular-nums"
            min={5}
            step={5}
            type="number"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PRICE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={cn(
                  "inline-flex min-h-10 items-center gap-1 rounded-full px-3 font-medium text-xs tabular-nums transition-all active:scale-95",
                  Number(cost) === preset
                    ? "bg-orange-500 text-white"
                    : "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
                )}
                onClick={() => setCost(String(preset))}
              >
                <IconCoin
                  className={Number(cost) === preset ? "text-white" : "text-amber-500"}
                  size={13}
                  stroke={2.1}
                />
                <span>{preset}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-neutral-500 dark:text-neutral-400">
            {isFa
              ? `بر اساس ${activeHabitsCount} عادت فعال شما، این پاداش معادل حدود ${estimatedDays} روز تلاش است.`
              : `Based on your ${activeHabitsCount} active habits, this equals ~${estimatedDays} days of effort.`}
          </p>
        </div>

        {/* Stacked Apple HIG Action Buttons */}
        <div className="flex flex-col gap-2 pt-2">
          <Button
            className="min-h-11 w-full rounded-xl"
            disabled={isSubmitting || !title.trim()}
            type="submit"
          >
            {t.common.save}
          </Button>
          <Button
            className="min-h-11 w-full rounded-xl bg-neutral-200/70 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
            disabled={isSubmitting}
            type="button"
            variant="ghost"
            onClick={onCancel}
          >
            {t.common.cancel}
          </Button>
          {isEdit && onDelete && (
            <Button
              className="min-h-11 w-full gap-1.5 rounded-xl bg-rose-500/[0.08] text-rose-600 hover:bg-rose-500/[0.14] dark:bg-rose-500/[0.12] dark:text-rose-400"
              disabled={isSubmitting}
              type="button"
              variant="ghost"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <IconTrash size={16} stroke={1.85} />
              <span>{t.common.delete}</span>
            </Button>
          )}
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        maxWidth="sm"
        title={isFa ? "حذف پاداش" : "Delete Reward"}
        onClose={() => setIsDeleteModalOpen(false)}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
              <IconAlertTriangle size={20} stroke={2} />
            </div>
            <p className="text-neutral-600 text-xs leading-relaxed dark:text-neutral-300">
              {isFa
                ? "آیا از حذف این پاداش مطمئن هستید؟ این عملیات قابل بازگشت نیست."
                : "Are you sure you want to delete this reward? This action cannot be undone."}
            </p>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            <Button
              className="min-h-11 w-full rounded-xl bg-rose-600 text-white hover:bg-rose-700"
              disabled={isSubmitting}
              type="button"
              onClick={handleDeleteConfirm}
            >
              {t.common.delete}
            </Button>
            <Button
              className="min-h-11 w-full rounded-xl bg-neutral-200/70 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-800 dark:text-neutral-200"
              disabled={isSubmitting}
              type="button"
              variant="ghost"
              onClick={() => setIsDeleteModalOpen(false)}
            >
              {t.common.cancel}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
