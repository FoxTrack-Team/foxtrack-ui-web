import type { SupabaseClient } from "@supabase/supabase-js";

import {
  db,
  setApplyingRemoteSync,
  SYNCED_TABLES,
  type SyncOutboxItem,
  type SyncTableName,
} from "@/db/database";

const SYNC_TABLE = "foxtrack_records";
const SYNC_BATCH_SIZE = 100;
const PULL_PAGE_SIZE = 1000;

export interface RemoteSyncRecord {
  data: Record<string, unknown>;
  deleted_at: number | null;
  record_id: string;
  table_name: SyncTableName;
  updated_at: number;
  user_id: string;
}

export interface SyncResult {
  pulledCount: number;
  pushedCount: number;
  syncedAt: number;
}

function getStorageKey(userId: string, field: "cursor" | "lastSyncedAt"): string {
  return `foxtrack.sync.${userId}.${field}`;
}

function readStorageNumber(key: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(key);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeStorageNumber(key: string, value: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    /* ignore storage quota or private mode errors */
  }
}

export function getLastSyncedAt(userId: string): number {
  return readStorageNumber(getStorageKey(userId, "lastSyncedAt"));
}

export function getSyncCursor(userId: string): number {
  return readStorageNumber(getStorageKey(userId, "cursor"));
}

export function getRecordUpdatedAt(record: Record<string, unknown> | undefined): number {
  if (!record) return 0;
  if (typeof record.updatedAt === "number") return record.updatedAt;
  if (typeof record.updatedAt === "string") {
    const parsed = Date.parse(record.updatedAt);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof record.completedAt === "number") return record.completedAt;
  if (typeof record.createdAt === "number") return record.createdAt;
  return 0;
}

function getRecordId(tableName: SyncTableName, record: Record<string, unknown>): string {
  return tableName === "settings" ? String(record.key ?? "") : String(record.id ?? "");
}

function isSyncedTableName(value: string): value is SyncTableName {
  return (SYNCED_TABLES as readonly string[]).includes(value);
}

async function collectInitialLocalRecords(
  existingOutbox: Map<string, SyncOutboxItem>,
): Promise<SyncOutboxItem[]> {
  const seeded: SyncOutboxItem[] = [];
  const fallbackNow = Date.now();

  for (const tableName of SYNCED_TABLES) {
    const rows = (await db.table(tableName).toArray()) as Record<string, unknown>[];
    for (const row of rows) {
      const recordId = getRecordId(tableName, row);
      if (!recordId) continue;
      if (tableName === "settings" && recordId.startsWith("sync:")) continue;

      const key = `${tableName}:${recordId}`;
      if (existingOutbox.has(key)) continue;

      seeded.push({
        key,
        op: "upsert",
        recordId,
        tableName,
        updatedAt: getRecordUpdatedAt(row) || fallbackNow,
      });
    }
  }

  return seeded;
}

async function applyRemoteRecords(
  remoteRows: RemoteSyncRecord[],
  pendingOutbox: Map<string, SyncOutboxItem>,
): Promise<{
  maxRemoteUpdatedAt: number;
  pulledCount: number;
  supersededOutboxKeys: string[];
}> {
  let pulledCount = 0;
  let maxRemoteUpdatedAt = 0;
  const supersededOutboxKeys: string[] = [];

  setApplyingRemoteSync(true);
  try {
    for (const remote of remoteRows) {
      if (remote.updated_at > maxRemoteUpdatedAt) {
        maxRemoteUpdatedAt = remote.updated_at;
      }
      if (!isSyncedTableName(remote.table_name)) continue;

      const key = `${remote.table_name}:${remote.record_id}`;
      const localPending = pendingOutbox.get(key);
      if (localPending && localPending.updatedAt >= remote.updated_at) {
        // Local pending mutation is newer or equal -> keep local and push it.
        continue;
      }

      const table = db.table(remote.table_name);
      const existingLocal = (await table.get(remote.record_id)) as
        Record<string, unknown> | undefined;
      const localUpdatedAt = getRecordUpdatedAt(existingLocal);

      if (remote.deleted_at !== null) {
        if (existingLocal && remote.deleted_at >= localUpdatedAt) {
          await table.delete(remote.record_id);
          if (pendingOutbox.delete(key)) {
            supersededOutboxKeys.push(key);
          }
          pulledCount += 1;
        }
        continue;
      }

      if (!existingLocal || remote.updated_at > localUpdatedAt) {
        await table.put(remote.data);
        if (pendingOutbox.delete(key)) {
          supersededOutboxKeys.push(key);
        }
        pulledCount += 1;
      }
    }
  } finally {
    setApplyingRemoteSync(false);
  }

  return { maxRemoteUpdatedAt, pulledCount, supersededOutboxKeys };
}

export async function syncWithSupabase(
  supabase: SupabaseClient,
  userId: string,
): Promise<SyncResult> {
  const outboxRows = await db.syncOutbox.toArray();
  const pendingOutbox = new Map<string, SyncOutboxItem>(outboxRows.map((item) => [item.key, item]));

  const cursor = getSyncCursor(userId);
  const lastSyncedAt = getLastSyncedAt(userId);

  // On first sync for this user on this device, include all existing local guest data.
  if (lastSyncedAt === 0) {
    const initialItems = await collectInitialLocalRecords(pendingOutbox);
    for (const item of initialItems) {
      pendingOutbox.set(item.key, item);
    }
  }

  // 1. Pull all remote records for this user (paginated, immune to client clock skew / offline order)
  const remoteRows: RemoteSyncRecord[] = [];
  let offset = 0;
  while (true) {
    const { data: pageData, error: pullError } = await supabase
      .from(SYNC_TABLE)
      .select("user_id, table_name, record_id, data, updated_at, deleted_at")
      .eq("user_id", userId)
      .range(offset, offset + PULL_PAGE_SIZE - 1);

    if (pullError) {
      throw new Error(pullError.message);
    }

    const page = (pageData ?? []) as RemoteSyncRecord[];
    remoteRows.push(...page);
    if (page.length < PULL_PAGE_SIZE) {
      break;
    }
    offset += PULL_PAGE_SIZE;
  }

  const { maxRemoteUpdatedAt, pulledCount, supersededOutboxKeys } = await applyRemoteRecords(
    remoteRows,
    pendingOutbox,
  );

  // 2. Push remaining local mutations to Supabase
  const recordsToPush: RemoteSyncRecord[] = [];
  const pushedSnapshots = new Map<string, number>();

  for (const item of pendingOutbox.values()) {
    if (item.op === "delete") {
      recordsToPush.push({
        data: {},
        deleted_at: item.updatedAt,
        record_id: item.recordId,
        table_name: item.tableName,
        updated_at: item.updatedAt,
        user_id: userId,
      });
      pushedSnapshots.set(item.key, item.updatedAt);
      continue;
    }

    const localRecord = (await db.table(item.tableName).get(item.recordId)) as
      Record<string, unknown> | undefined;

    if (!localRecord) {
      pushedSnapshots.set(item.key, item.updatedAt);
      continue;
    }

    const effectiveUpdatedAt = Math.max(item.updatedAt, getRecordUpdatedAt(localRecord));
    recordsToPush.push({
      data: localRecord,
      deleted_at: null,
      record_id: item.recordId,
      table_name: item.tableName,
      updated_at: effectiveUpdatedAt,
      user_id: userId,
    });
    pushedSnapshots.set(item.key, item.updatedAt);
  }

  for (let i = 0; i < recordsToPush.length; i += SYNC_BATCH_SIZE) {
    const batch = recordsToPush.slice(i, i + SYNC_BATCH_SIZE);
    const { error: pushError } = await supabase
      .from(SYNC_TABLE)
      .upsert(batch, { onConflict: "user_id,table_name,record_id" });

    if (pushError) {
      throw new Error(pushError.message);
    }
  }

  // Clear only outbox entries that were NOT modified again while sync was in flight
  for (const key of supersededOutboxKeys) {
    const original = outboxRows.find((row) => row.key === key);
    if (original) {
      pushedSnapshots.set(key, original.updatedAt);
    }
  }
  if (pushedSnapshots.size > 0) {
    await db.transaction("rw", db.syncOutbox, async () => {
      for (const [key, snapshotTs] of pushedSnapshots) {
        const current = await db.syncOutbox.get(key);
        if (current && current.updatedAt <= snapshotTs) {
          await db.syncOutbox.delete(key);
        }
      }
    });
  }

  const syncedAt = Date.now();
  const nextCursor = Math.max(
    cursor,
    maxRemoteUpdatedAt,
    ...recordsToPush.map((r) => r.updated_at),
  );
  if (nextCursor > 0) {
    writeStorageNumber(getStorageKey(userId, "cursor"), nextCursor);
  }
  writeStorageNumber(getStorageKey(userId, "lastSyncedAt"), syncedAt);

  return {
    pulledCount,
    pushedCount: recordsToPush.length,
    syncedAt,
  };
}
