import { z } from "zod";

const id = z.string().min(1).max(100);

export const savedViewFilters = z.strictObject({
  q: z.string().trim().max(200).optional(),
  team_id: id.optional(),
  column_id: id.optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  assignee_id: id.optional(),
  due: z.enum(["overdue", "scheduled", "unscheduled"]).optional(),
});
