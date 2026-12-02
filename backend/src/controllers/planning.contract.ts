import { z } from "zod";

const id = z.string().min(1).max(100);
const name = z.string().trim().min(1).max(100);
const date = z.iso.date();
const hours = z.number().int().min(0).max(10_000);
const sprint = z.strictObject({
  sprint_id: id,
  name,
  start: date,
  end: date,
  status: z.enum(["planned", "active", "completed"]),
}).refine((entry) => entry.start <= entry.end, { message: "End date must be on or after start date" });
const milestone = z.strictObject({ milestone_id: id, name, date });
const estimate = z.strictObject({ task_id: id, hours });
const assignment = z.strictObject({
  task_id: id,
  sprint_id: id.nullable(),
  position: z.number().int().min(0).max(10_000),
});
const dependency = z.strictObject({ task_id: id, depends_on: id });
const capacity = z.strictObject({ team_id: id, hours });

export const planSchema = z.object({
  revision: z.number().int().min(0),
  sprints: z.array(sprint),
  milestones: z.array(milestone),
  assignments: z.array(assignment),
  estimates: z.array(estimate),
  dependencies: z.array(dependency),
  capacity: z.array(capacity),
});

export const planningUpdate = z.strictObject({
  expected_revision: z.number().int().min(0),
  change: z.discriminatedUnion("action", [
    z.strictObject({ action: z.literal("save_sprint"), sprint }),
    z.strictObject({ action: z.literal("delete_sprint"), sprint_id: id }),
    z.strictObject({ action: z.literal("save_milestone"), milestone }),
    z.strictObject({ action: z.literal("delete_milestone"), milestone_id: id }),
    z.strictObject({ action: z.literal("assign_task"), assignment }),
    z.strictObject({ action: z.literal("add_dependency"), dependency }),
    z.strictObject({ action: z.literal("remove_dependency"), dependency }),
    z.strictObject({ action: z.literal("estimate_task"), estimate }),
    z.strictObject({ action: z.literal("set_capacity"), capacity }),
  ]),
});

export type ProjectPlan = z.infer<typeof planSchema>;
export type PlanningChange = z.infer<typeof planningUpdate>["change"];
export type PlanningDependency = z.infer<typeof dependency>;
