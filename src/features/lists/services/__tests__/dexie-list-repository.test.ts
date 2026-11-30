import { beforeEach, describe, expect, it } from "vitest";

import { taskRepository } from "@/features/tasks/services/dexie-task-repository";

import { db } from "@/db/database";

import { listRepository } from "../dexie-list-repository";

describe("DexieListRepository", () => {
  beforeEach(async () => {
    await db.taskLists.clear();
    await db.tasks.clear();
  });

  it("creates and updates projects with sequential ordering", async () => {
    const initial = await listRepository.getAll();
    expect(initial).toHaveLength(0);

    const work = await listRepository.create({ color: "orange", icon: "briefcase", name: "Work" });
    expect(work.order).toBe(0);

    const updated = await listRepository.update(work.id, { name: "Office" });
    expect(updated.name).toBe("Office");
  });

  it("unlinks tasks when deleting a project with unlink_tasks policy", async () => {
    const list = await listRepository.create({ color: "blue", icon: "book", name: "Study" });
    const task = await taskRepository.create({ listId: list.id, title: "Read Chapter 1" });

    await listRepository.delete(list.id, "unlink_tasks");

    const remainingList = await db.taskLists.get(list.id);
    expect(remainingList).toBeUndefined();

    const unlinkedTask = await db.tasks.get(task.id);
    expect(unlinkedTask?.listId).toBeNull();
  });

  it("deletes tasks when deleting a project with delete_tasks policy", async () => {
    const list = await listRepository.create({ color: "rose", icon: "heart", name: "Fitness" });
    const task = await taskRepository.create({ listId: list.id, title: "Morning run" });

    await listRepository.delete(list.id, "delete_tasks");

    expect(await db.tasks.get(task.id)).toBeUndefined();
  });
});
