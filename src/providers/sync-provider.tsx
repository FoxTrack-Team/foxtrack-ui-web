"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useAuth } from "@/providers/auth-provider";

import { getSupabaseClient } from "@/lib/supabase/client";
import { getLastSyncedAt, syncWithSupabase } from "@/lib/supabase/sync";

import { subscribeToSyncOutbox } from "@/db/database";

export type SyncStatus = "error" | "idle" | "offline" | "synced" | "syncing";

interface SyncContextValue {
  errorMessage: string | null;
  lastSyncedAt: number | null;
  status: SyncStatus;
  syncNow: () => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

const FOREGROUND_THROTTLE_MS = 30_000;
const OUTBOX_DEBOUNCE_MS = 1_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const { isConfigured, user } = useAuth();
  const userId = user?.id ?? null;

  const [status, setStatus] = useState<SyncStatus>("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const rerunRequestedRef = useRef(false);
  const lastAttemptRef = useRef(0);

  const syncNow = useCallback(async () => {
    if (!isConfigured || !userId) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatus("offline");
      return;
    }
    if (inFlightRef.current) {
      rerunRequestedRef.current = true;
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) return;

    inFlightRef.current = true;
    try {
      do {
        rerunRequestedRef.current = false;
        lastAttemptRef.current = Date.now();
        setStatus("syncing");
        setErrorMessage(null);

        try {
          const result = await syncWithSupabase(supabase, userId);
          setLastSyncedAt(result.syncedAt);
          setStatus("synced");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Sync failed";
          setErrorMessage(msg);
          setStatus("error");
          break;
        }
      } while (rerunRequestedRef.current);
    } finally {
      inFlightRef.current = false;
    }
  }, [isConfigured, userId]);

  useEffect(() => {
    if (!userId || !isConfigured) return;

    const storedTs = getLastSyncedAt(userId);
    const initialTimer = setTimeout(() => {
      if (storedTs > 0) {
        setLastSyncedAt(storedTs);
      }
      void syncNow();
    }, 0);

    function handleOnline() {
      void syncNow();
    }

    function handleVisibility() {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastAttemptRef.current < FOREGROUND_THROTTLE_MS) return;
      void syncNow();
    }

    let outboxTimer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribeOutbox = subscribeToSyncOutbox(() => {
      if (outboxTimer) clearTimeout(outboxTimer);
      outboxTimer = setTimeout(() => {
        void syncNow();
      }, OUTBOX_DEBOUNCE_MS);
    });

    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearTimeout(initialTimer);
      if (outboxTimer) clearTimeout(outboxTimer);
      unsubscribeOutbox();
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isConfigured, syncNow, userId]);

  const value = useMemo<SyncContextValue>(
    () => ({
      errorMessage,
      lastSyncedAt,
      status,
      syncNow,
    }),
    [errorMessage, lastSyncedAt, status, syncNow],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) {
    throw new Error("useSync must be used within a SyncProvider");
  }
  return ctx;
}
