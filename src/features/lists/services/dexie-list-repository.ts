import { db as defaultDb, FoxTrackDatabase } from "@/db/database";

import {
  CreateTaskListInput,
  CreateTaskListInputSchema,
  DeleteTaskListPolicy,
  TaskList,
  TaskListSchema,
  UpdateTaskListInput,
  UpdateTaskListInputSchema,
} from "../types";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "list-" + Date.now() + "-" + Math.random().toString(36).substring(2, 9);
}

export class DexieListRepository {
  private database: FoxTrackDatabase;

  constructor(database: FoxTrackDatabase = defaultDb) {
    this.database = database;
  }

  async getAll(): Promise<TaskList[]> {
    return await this.database.taskLists.orderBy("order").toArray();
  }

  async create(input: CreateTaskListInput): Promise<TaskList> {
    const validated = CreateTaskListInputSchema.parse(input);
    const existing = await this.database.taskLists.toArray();
    const maxOrder = existing.reduce((max, item) => Math.max(max, item.order), -1);
    const now = Date.now();

    const list: TaskList = {
      color: validated.color,
      createdAt: now,
      icon: validated.icon,
      id: generateId(),
      name: validated.name,
      order: maxOrder + 1,
      updatedAt: now,
    };

    TaskListSchema.parse(list);
    await this.database.taskLists.add(list);
    return list;
  }

  async update(id: string, input: UpdateTaskListInput): Promise<TaskList> {
    const existing = await this.database.taskLists.get(id);
    if (!existing) {
      throw new Error(`Project with id ${id} not found`);
    }

    const validated = UpdateTaskListInputSchema.parse(input);
    const updated: TaskList = {
      ...existing,
      ...validated,
      updatedAt: Date.now(),
    };

    TaskListSchema.parse(updated);
    await this.database.taskLists.put(updated);
    return updated;
  }

  async delete(id: string, policy: DeleteTaskListPolicy = "unlink_tasks"): Promise<void> {
    const existing = await this.database.taskLists.get(id);
    if (!existing) return;

    const now = Date.now();

    await this.database.transaction(
      "rw",
      this.database.taskLists,
      this.database.tasks,
      async () => {
        const affectedTasks = await this.database.tasks.where("listId").equals(id).toArray();
        if (policy === "delete_tasks") {
          for (const task of affectedTasks) {
            await this.database.tasks.delete(task.id);
          }
        } else {
          for (const task of affectedTasks) {
            await this.database.tasks.update(task.id, {
              listId: null,
              updatedAt: now,
            });
          }
        }
        await this.database.taskLists.delete(id);
      },
    );
  }
}

export const listRepository = new DexieListRepository();
