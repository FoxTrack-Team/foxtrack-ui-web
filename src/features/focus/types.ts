import { z } from "zod";

export const FocusModeEnum = z.enum(["focus", "short_break", "long_break"]);
export type FocusMode = z.infer<typeof FocusModeEnum>;

export const FocusSessionSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().nullable().optional(),
  taskTitle: z.string().optional(),
  mode: FocusModeEnum,
  durationMinutes: z.number().int().min(1),
  dateKey: z.string(),
  completedAt: z.number(),
});

export type FocusSession = z.infer<typeof FocusSessionSchema>;
