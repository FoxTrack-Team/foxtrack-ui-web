"use client";

import { useState } from "react";

import {
  IconBrandGoogle,
  IconCheck,
  IconCloudCheck,
  IconCloudOff,
  IconLogout,
  IconRefresh,
  IconUser,
} from "@tabler/icons-react";

import { useAuth } from "@/providers/auth-provider";
import { useTranslation } from "@/providers/settings-provider";
import { useSync } from "@/providers/sync-provider";

import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";

import { cn } from "@/lib/utils";

export function AccountSection() {
  const { language, t } = useTranslation();
  const { authError, isLoading, signInWithGoogle, signOut, user } = useAuth();
  const { errorMessage, lastSyncedAt, status, syncNow } = useSync();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSignOutOpen, setIsSignOutOpen] = useState(false);
  const visibleError = errorMsg ?? authError;

  async function handleGoogleSignIn() {
    setErrorMsg(null);
    try {
      setIsSubmitting(true);
      const res = await signInWithGoogle();
      if (!res.ok) {
        setErrorMsg(res.error ?? t.common.retry);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="h-44 animate-pulse rounded-2xl bg-white shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]" />
    );
  }

  if (user) {
    const fullName =
      typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "";
    const displayName = fullName || user.email || "FoxTrack";
    const initial = (displayName[0] ?? "F").toUpperCase();

    const syncLabel =
      status === "syncing"
        ? t.auth.syncSyncing
        : status === "offline"
          ? t.auth.syncOffline
          : status === "error"
            ? t.auth.syncError
            : lastSyncedAt
              ? `${t.auth.syncLastSynced}: ${new Intl.DateTimeFormat(
                  language === "fa" ? "fa-IR" : "en-US",
                  { hour: "2-digit", minute: "2-digit" },
                ).format(new Date(lastSyncedAt))}`
              : t.auth.syncNever;

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-orange-500/15 font-bold text-lg text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
            {initial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-neutral-900 text-sm dark:text-neutral-100">
              {displayName}
            </p>
            {fullName && user.email ? (
              <p className="mt-0.5 truncate text-neutral-500 text-xs dark:text-neutral-400">
                {user.email}
              </p>
            ) : null}
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 font-medium text-[11px] text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <IconCheck size={12} stroke={2.4} />
              <span>{t.auth.signedInBadge}</span>
            </span>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  status === "error"
                    ? "bg-rose-500/12 text-rose-600 dark:text-rose-400"
                    : status === "offline"
                      ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                      : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
                )}
              >
                {status === "error" || status === "offline" ? (
                  <IconCloudOff size={18} stroke={2} />
                ) : (
                  <IconCloudCheck size={18} stroke={2} />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900 text-xs dark:text-neutral-100">
                  {t.auth.syncTitle}
                </p>
                <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                  {syncLabel}
                </p>
              </div>
            </div>

            <Button
              className="h-9 shrink-0 gap-1.5 rounded-xl px-3 text-xs"
              disabled={status === "syncing"}
              type="button"
              variant="outline"
              onClick={() => void syncNow()}
            >
              <IconRefresh
                className={cn(status === "syncing" && "animate-spin")}
                size={14}
                stroke={2}
              />
              <span>{t.auth.syncNow}</span>
            </Button>
          </div>

          {status === "error" && errorMessage ? (
            <p className="rounded-xl bg-rose-500/[0.08] px-3 py-2 text-[11px] text-rose-600 dark:bg-rose-500/[0.14] dark:text-rose-400">
              {errorMessage}
            </p>
          ) : null}
        </div>

        <Button
          className="h-11 w-full gap-2 rounded-xl bg-rose-500/[0.08] text-rose-600 text-xs hover:bg-rose-500/[0.14] hover:text-rose-700 dark:bg-rose-500/[0.12] dark:text-rose-400 dark:hover:bg-rose-500/[0.2]"
          type="button"
          variant="ghost"
          onClick={() => setIsSignOutOpen(true)}
        >
          <IconLogout size={16} stroke={2} />
          <span>{t.auth.signOut}</span>
        </Button>

        <Modal
          description={t.auth.signOutConfirmDesc}
          isOpen={isSignOutOpen}
          maxWidth="sm"
          title={t.auth.signOutConfirmTitle}
          onClose={() => setIsSignOutOpen(false)}
        >
          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button
              className="h-10 w-full rounded-xl text-xs sm:h-9 sm:w-auto"
              type="button"
              variant="outline"
              onClick={() => setIsSignOutOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button
              className="h-10 w-full rounded-xl text-xs sm:h-9 sm:w-auto"
              type="button"
              variant="destructive"
              onClick={async () => {
                await signOut();
                setIsSignOutOpen(false);
              }}
            >
              {t.auth.signOut}
            </Button>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3.5 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300">
          <IconUser size={20} stroke={1.9} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-neutral-900 text-sm dark:text-neutral-100">
              {t.auth.guestTitle}
            </p>
            <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium text-[11px] text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400">
              {t.auth.guestBadge}
            </span>
          </div>
          <p className="mt-0.5 text-neutral-500 text-xs leading-relaxed dark:text-neutral-400">
            {t.auth.guestSubtitle}
          </p>
        </div>
      </div>

      <div className="space-y-3.5 rounded-2xl bg-white p-4 shadow-2xs ring-1 ring-black/[0.04] dark:bg-neutral-900/80 dark:ring-white/[0.06]">
        <p className="text-neutral-600 text-xs leading-relaxed dark:text-neutral-300">
          {t.auth.googleSubtitle}
        </p>

        {visibleError ? (
          <p className="rounded-xl bg-rose-500/[0.08] px-3 py-2 text-rose-600 text-xs dark:bg-rose-500/[0.14] dark:text-rose-400">
            {visibleError}
          </p>
        ) : null}

        <Button
          className="h-11 w-full gap-2 rounded-xl bg-neutral-900 font-semibold text-white text-xs shadow-2xs transition-transform hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-neutral-900 dark:hover:bg-neutral-100"
          disabled={isSubmitting}
          type="button"
          onClick={handleGoogleSignIn}
        >
          <IconBrandGoogle size={18} stroke={2} />
          <span>{t.auth.continueWithGoogle}</span>
        </Button>
      </div>
    </div>
  );
}
