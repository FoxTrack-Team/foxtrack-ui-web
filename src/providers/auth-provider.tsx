"use client";

import { createContext, useContext, useEffect, useState } from "react";

import { Capacitor, registerPlugin } from "@capacitor/core";
import type { Session, User } from "@supabase/supabase-js";

import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface AuthActionResult {
  error?: string;
  ok: boolean;
}

interface FoxTrackOAuthPlugin {
  openUrl(options: { url: string }): Promise<void>;
}

const FoxTrackOAuth = registerPlugin<FoxTrackOAuthPlugin>("FoxTrackOAuth");
const NATIVE_REDIRECT_URL = "com.foxtrack.app://auth/callback";

interface AuthContextValue {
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
  const [isLoading, setIsLoading] = useState<boolean>(isConfigured);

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
      setIsLoading(false);
    });

    async function handleOAuthCallback(event: Event) {
      const detail = (event as CustomEvent<{ url?: string }>).detail;
      const callbackUrl = detail?.url;
      if (!callbackUrl || !supabase) return;

      try {
        const parsed = new URL(callbackUrl);
        const code = parsed.searchParams.get("code");
        if (code) {
          await supabase.auth.exchangeCodeForSession(code);
          return;
        }
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
        }
      } catch {
        /* ignore malformed callback */
      }
    }

    window.addEventListener("foxtrackOAuthCallback", handleOAuthCallback);

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
      window.removeEventListener("foxtrackOAuthCallback", handleOAuthCallback);
    };
  }, []);

  async function signInWithGoogle(): Promise<AuthActionResult> {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: "Supabase is not configured", ok: false };
    }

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
  }

  return (
    <AuthContext.Provider
      value={{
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
      isConfigured: false,
      isLoading: false,
      session: null,
      signInWithGoogle: async () => ({ error: "AuthProvider missing", ok: false }),
      signOut: async () => {},
      user: null,
    };
  }
  return ctx;
}
