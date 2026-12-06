import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { enDictionary } from "@/lib/i18n/dictionaries/en";

import { AccountSection } from "./index";

const mockSignInWithGoogle = vi.fn();
const mockSignOut = vi.fn();
const mockSyncNow = vi.fn();

let mockAuthState = {
  authError: null as string | null,
  isConfigured: true,
  isLoading: false,
  session: null,
  signInWithGoogle: mockSignInWithGoogle,
  signOut: mockSignOut,
  user: null as {
    email?: string;
    user_metadata?: { full_name?: string };
  } | null,
};

let mockSyncState = {
  errorMessage: null as string | null,
  lastSyncedAt: null as number | null,
  status: "idle" as "error" | "idle" | "offline" | "synced" | "syncing",
  syncNow: mockSyncNow,
};

vi.mock("@/providers/auth-provider", () => ({
  useAuth: () => mockAuthState,
}));

vi.mock("@/providers/sync-provider", () => ({
  useSync: () => mockSyncState,
}));

vi.mock("@/providers/settings-provider", () => ({
  useTranslation: () => ({ language: "en", t: enDictionary }),
}));

describe("AccountSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState = {
      authError: null,
      isConfigured: true,
      isLoading: false,
      session: null,
      signInWithGoogle: mockSignInWithGoogle,
      signOut: mockSignOut,
      user: null,
    };
    mockSyncState = {
      errorMessage: null,
      lastSyncedAt: null,
      status: "idle",
      syncNow: mockSyncNow,
    };
  });

  it("renders guest mode card and triggers Google sign-in on click", async () => {
    mockSignInWithGoogle.mockResolvedValueOnce({ ok: true });

    render(<AccountSection />);

    expect(screen.getByText(enDictionary.auth.guestTitle)).toBeInTheDocument();
    const googleButton = screen.getByRole("button", {
      name: enDictionary.auth.continueWithGoogle,
    });
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockSignInWithGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it("shows an error message when Google sign-in fails", async () => {
    mockSignInWithGoogle.mockResolvedValueOnce({
      error: "OAuth popup blocked",
      ok: false,
    });

    render(<AccountSection />);

    fireEvent.click(screen.getByRole("button", { name: enDictionary.auth.continueWithGoogle }));

    expect(await screen.findByText("OAuth popup blocked")).toBeInTheDocument();
  });

  it("renders signed-in profile, cloud sync action, and confirms sign out", async () => {
    mockSignOut.mockResolvedValueOnce(undefined);
    mockSyncNow.mockResolvedValueOnce(undefined);
    mockAuthState.user = {
      email: "danial@example.com",
      user_metadata: { full_name: "Danial" },
    };

    render(<AccountSection />);

    expect(screen.getByText("Danial")).toBeInTheDocument();
    expect(screen.getByText("danial@example.com")).toBeInTheDocument();
    expect(screen.getByText(enDictionary.auth.signedInBadge)).toBeInTheDocument();
    expect(screen.getByText(enDictionary.auth.syncTitle)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: enDictionary.auth.syncNow }));
    expect(mockSyncNow).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: enDictionary.auth.signOut }));
    expect(screen.getByText(enDictionary.auth.signOutConfirmTitle)).toBeInTheDocument();

    const signOutButtons = screen.getAllByRole("button", {
      name: enDictionary.auth.signOut,
    });
    fireEvent.click(signOutButtons[signOutButtons.length - 1]!);

    await waitFor(() => {
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });
});
