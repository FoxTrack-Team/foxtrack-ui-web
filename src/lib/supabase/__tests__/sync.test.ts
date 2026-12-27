import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { type RemoteSyncRecord, syncWithSupabase } from "@/lib/supabase/sync";

import { db, setApplyingRemoteSync } from "@/db/database";

function createMockSupabase(initialRemote: RemoteSyncRecord[] = []) {
  const remoteStore = [...initialRemote];
  const upsertMock = vi.fn(async (batch: RemoteSyncRecord[]) => {
    for (const item of batch) {
      const idx = remoteStore.findIndex(
        (r) =>
          r.user_id === item.user_id &&
          r.table_name === item.table_name &&
          r.record_id === item.record_id,
      );
      if (idx >= 0) {
        remoteStore[idx] = item;
      } else {
        remoteStore.push(item);
      }
    }
    return { error: null };
  });

  function makeQuery() {
    let minUpdatedAt = 0;
    let rangeFrom = 0;
    let rangeTo = Number.POSITIVE_INFINITY;
    let userIdFilter = "";

    const builder = {
      eq(col: string, val: string) {
        if (col === "user_id") userIdFilter = val;
        return builder;
      },
      gt(_col: string, val: number) {
        minUpdatedAt = val;
        return builder;
      },
      range(from: number, to: number) {
        rangeFrom = from;
        rangeTo = to;
        return builder;
      },
      select() {
        return builder;
      },
      then(resolve: (res: { data: RemoteSyncRecord[]; error: null }) => void) {
        const filtered = remoteStore
          .filter(
            (r) =>
              (!userIdFilter || r.user_id === userIdFilter) &&
              (minUpdatedAt === 0 || r.updated_at > minUpdatedAt),
          )
          .slice(rangeFrom, rangeTo + 1);
        resolve({ data: filtered, error: null });
      },
    };
    return builder;
  }

  const client = {
    from: vi.fn(() => ({
      ...makeQuery(),
      upsert: upsertMock,
    })),
  } as unknown as SupabaseClient;

  return { client, remoteStore, upsertMock };
}

describe("syncWithSupabase", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await Promise.all([
      db.tasks.clear(),
      db.taskLists.clear(),
      db.categories.clear(),
      db.habits.clear(),
      db.habitLogs.clear(),
      db.rewards.clear(),
      db.coinLogs.clear(),
      db.focusSessions.clear(),
      db.settings.clear(),
      db.syncOutbox.clear(),
    ]);
  });

  it("pushes guest local records on first sync and pulls remote records", async () => {
    setApplyingRemoteSync(true);
    try {
      await db.tasks.put({
        completed: false,
        createdAt: 1000,
        dueDate: null,
        id: "task-local-1",
        priority: "medium",
        title: "Local guest task",
        updatedAt: 1000,
      });
    } finally {
      setApplyingRemoteSync(false);
    }

    const { client, remoteStore } = createMockSupabase([
      {
        data: {
          completed: true,
          createdAt: 2000,
          dueDate: null,
          id: "task-remote-1",
          priority: "high",
          title: "Remote cloud task",
          updatedAt: 2000,
        },
        deleted_at: null,
        record_id: "task-remote-1",
        table_name: "tasks",
        updated_at: 2000,
        user_id: "user-1",
      },
    ]);

    const result = await syncWithSupabase(client, "user-1");

    expect(result.pushedCount).toBe(1);
    expect(result.pulledCount).toBe(1);

    const localTasks = await db.tasks.toArray();
    expect(localTasks.map((t) => t.id).sort()).toEqual(["task-local-1", "task-remote-1"]);
    expect(remoteStore.map((r) => r.record_id).sort()).toEqual(["task-local-1", "task-remote-1"]);
  });

  it("resolves conflicts using Last-Write-Wins and applies remote deletes", async () => {
    setApplyingRemoteSync(true);
    try {
      await db.tasks.put({
        completed: false,
        createdAt: 1000,
        dueDate: null,
        id: "task-conflict",
        priority: "low",
        title: "Newer local title",
        updatedAt: 5000,
      });
      await db.tasks.put({
        completed: false,
        createdAt: 1000,
        dueDate: null,
        id: "task-deleted-remotely",
        priority: "medium",
        title: "To be deleted",
        updatedAt: 1000,
      });
    } finally {
      setApplyingRemoteSync(false);
    }
    await db.syncOutbox.put({
      key: "tasks:task-conflict",
      op: "upsert",
      recordId: "task-conflict",
      tableName: "tasks",
      updatedAt: 5000,
    });

    const { client, remoteStore } = createMockSupabase([
      {
        data: {
          completed: false,
          createdAt: 1000,
          dueDate: null,
          id: "task-conflict",
          priority: "low",
          title: "Older remote title",
          updatedAt: 3000,
        },
        deleted_at: null,
        record_id: "task-conflict",
        table_name: "tasks",
        updated_at: 3000,
        user_id: "user-1",
      },
      {
        data: {},
        deleted_at: 4000,
        record_id: "task-deleted-remotely",
        table_name: "tasks",
        updated_at: 4000,
        user_id: "user-1",
      },
    ]);

    await syncWithSupabase(client, "user-1");

    const kept = await db.tasks.get("task-conflict");
    expect(kept?.title).toBe("Newer local title");

    const deleted = await db.tasks.get("task-deleted-remotely");
    expect(deleted).toBeUndefined();

    const remoteConflict = remoteStore.find((r) => r.record_id === "task-conflict");
    expect((remoteConflict?.data as { title?: string }).title).toBe("Newer local title");
    expect(await db.syncOutbox.count()).toBe(0);
  });

  it("pulls habits created offline or with older client timestamps even when cursor is ahead", async () => {
    window.localStorage.setItem("foxtrack.sync.user-1.lastSyncedAt", "9000");
    window.localStorage.setItem("foxtrack.sync.user-1.cursor", "9000");

    const { client } = createMockSupabase([
      {
        data: {
          archived: false,
          categoryId: null,
          createdAt: 5000,
          endTime: null,
          frequencyType: "daily",
          id: "habit-offline-1",
          order: 0,
          reminderEnabled: true,
          reminderTime: null,
          startTime: "08:00",
          targetDays: [0, 1, 2, 3, 4, 5, 6],
          title: "Morning Walk",
          updatedAt: 5000,
        },
        deleted_at: null,
        record_id: "habit-offline-1",
        table_name: "habits",
        updated_at: 5000,
        user_id: "user-1",
      },
    ]);

    const result = await syncWithSupabase(client, "user-1");

    expect(result.pulledCount).toBe(1);
    const syncedHabit = await db.habits.get("habit-offline-1");
    expect(syncedHabit?.title).toBe("Morning Walk");
  });
});
