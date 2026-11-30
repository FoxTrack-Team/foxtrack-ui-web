import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsProvider } from "@/providers/settings-provider";

import { listRepository } from "@/features/lists/services/dexie-list-repository";

import { db } from "@/db/database";

import NewProjectPage from "../../new/page";

import { ProjectsManager } from "./index";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  usePathname: () => "/more/projects",
  useRouter: () => ({
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: mockPush,
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
}));

describe("ProjectsManager", () => {
  beforeEach(async () => {
    mockPush.mockClear();
    await db.taskLists.clear();
    await db.tasks.clear();
  });

  it("renders empty state when no projects exist", async () => {
    render(
      <SettingsProvider>
        <ProjectsManager />
      </SettingsProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("No projects yet")).toBeInTheDocument();
    });
  });

  it("navigates to /more/projects/new via FAB and opens project edit on click", async () => {
    await listRepository.create({ color: "orange", icon: "briefcase", name: "Side Project" });

    render(
      <SettingsProvider>
        <ProjectsManager />
      </SettingsProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("Side Project")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /New Project/i }));
    expect(mockPush).toHaveBeenCalledWith("/more/projects/new");

    fireEvent.click(screen.getByText("Side Project"));
    expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/more\/projects\/edit\?id=/));
  });

  it("creates a new project on NewProjectPage and navigates back to /more/projects", async () => {
    render(
      <SettingsProvider>
        <NewProjectPage />
      </SettingsProvider>,
    );

    const input = screen.getByPlaceholderText(/e\.g\. Work/i);
    fireEvent.change(input, { target: { value: "Roadmap" } });
    fireEvent.click(screen.getByRole("button", { name: /^Create Project$/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/more/projects");
    });

    const lists = await db.taskLists.toArray();
    expect(lists.some((l) => l.name === "Roadmap")).toBe(true);
  });
});
