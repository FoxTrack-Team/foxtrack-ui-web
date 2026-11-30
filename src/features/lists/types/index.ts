import { z } from "zod";

export const TaskListSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Project name cannot be empty"),
  color: z.string().min(1).default("blue"),
  icon: z.string().min(1).default("folder"),
  order: z.number().int().min(0),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type TaskList = z.infer<typeof TaskListSchema>;

export const CreateTaskListInputSchema = z.object({
  name: z.string().trim().min(1, "Project name cannot be empty"),
  color: z.string().min(1).default("blue"),
  icon: z.string().min(1).default("folder"),
});

export type CreateTaskListInput = z.input<typeof CreateTaskListInputSchema>;

export const UpdateTaskListInputSchema = z.object({
  name: z.string().trim().min(1, "Project name cannot be empty").optional(),
  color: z.string().min(1).optional(),
  icon: z.string().min(1).optional(),
  order: z.number().int().min(0).optional(),
});

export type UpdateTaskListInput = z.infer<typeof UpdateTaskListInputSchema>;

export type DeleteTaskListPolicy = "unlink_tasks" | "delete_tasks";
