"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";

import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Session, User } from "@supabase/supabase-js";

import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface AuthActionResult {
  error?: string;
  ok: boolean;
}

interface FoxTrackOAuthPlugin {
  consumePendingUrl(): Promise<{ url?: null | string }>;
  openUrl(options: { url: string }): Promise<void>;
}

const FoxTrackOAuth = registerPlugin<FoxTrackOAuthPlugin>("FoxTrackOAuth");
const NATIVE_REDIRECT_URL = "com.foxtrack.app://auth/callback";

interface AuthContextValue {
  authError: null | string;
  isConfigured: boolean;
  isLoading: boolean;
  session: Session | null;
  signInWithGoogle: () => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  user: User | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isConfigured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<null | string>(null);
  const [isLoading, setIsLoading] = useState<boolean>(isConfigured);
  const handledUrlRef = useRef<null | string>(null);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    let active = true;

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
        setUser(data.session?.user ?? null);
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setIsLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        setAuthError(null);
      }
      setIsLoading(false);
    });

    async function processCallbackUrl(callbackUrl: null | string | undefined) {
      if (!callbackUrl || !supabase) return;
      if (handledUrlRef.current === callbackUrl) return;
      handledUrlRef.current = callbackUrl;

      try {
        const parsed = new URL(callbackUrl);
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
        const callbackError =
          parsed.searchParams.get("error_description") ??
          parsed.searchParams.get("error") ??
          hashParams.get("error_description") ??
          hashParams.get("error");
        if (callbackError) {
          if (active) setAuthError(callbackError);
          return;
        }

        const code = parsed.searchParams.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error && active) {
            setAuthError(error.message);
          }
          return;
        }

        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error && active) {
            setAuthError(error.message);
          }
        }
      } catch (err) {
        if (active) {
          setAuthError(err instanceof Error ? err.message : "OAuth callback failed");
        }
      }
    }

    async function checkPendingNativeCallback() {
      if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("FoxTrackOAuth")) {
        return;
      }
      try {
        const res = await FoxTrackOAuth.consumePendingUrl();
        if (res?.url) {
          await processCallbackUrl(res.url);
        }
      } catch {
        /* ignore plugin errors */
      }
    }

    function handleOAuthCallback(event: Event) {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      void processCallbackUrl(detail?.url);
      if (Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("FoxTrackOAuth")) {
        void FoxTrackOAuth.consumePendingUrl().catch(() => {});
      }
    }

    function handleResumeCheck() {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void checkPendingNativeCallback();
    }

    window.addEventListener("foxtrackOAuthCallback", handleOAuthCallback);
    window.addEventListener("focus", handleResumeCheck);
    document.addEventListener("visibilitychange", handleResumeCheck);

    void checkPendingNativeCallback();

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
      window.removeEventListener("foxtrackOAuthCallback", handleOAuthCallback);
      window.removeEventListener("focus", handleResumeCheck);
      document.removeEventListener("visibilitychange", handleResumeCheck);
    };
  }, []);

  async function signInWithGoogle(): Promise<AuthActionResult> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: "Supabase is not configured", ok: false };
    }

    setAuthError(null);
    handledUrlRef.current = null;

    const isNative = Capacitor.isNativePlatform();
    const redirectTo = isNative
      ? NATIVE_REDIRECT_URL
      : `${window.location.origin}/settings/account/`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      options: {
        redirectTo,
        skipBrowserRedirect: isNative,
      },
      provider: "google",
    });

    if (error) {
      return { error: error.message, ok: false };
    }

    if (isNative && data?.url) {
      if (Capacitor.isPluginAvailable("FoxTrackOAuth")) {
        await FoxTrackOAuth.openUrl({ url: data.url });
      } else {
        window.open(data.url, "_system");
      }
    }

    return { ok: true };
  }

  async function signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setAuthError(null);
  }

  return (
    <AuthContext.Provider
      value={{
        authError,
        isConfigured,
        isLoading,
        session,
        signInWithGoogle,
        signOut,
        user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      authError: null,
      isConfigured: false,
      isLoading: false,
      session: null,
      signInWithGoogle: async () => ({ error: "Supabase is not configured", ok: false }),
      signOut: async () => {},
      user: null,
    };
  }
  return ctx;
}
