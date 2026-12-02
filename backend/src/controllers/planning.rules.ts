import type { PlanningDependency, ProjectPlan } from "./planning.contract.ts";
import { AppError } from "@/shared/errors/index.ts";

export function addDependency(existing: PlanningDependency[], dependency: PlanningDependency) {
  const adjacency = new Map<string, string[]>();
  for (const edge of existing) {
    const targets = adjacency.get(edge.task_id) ?? [];
    targets.push(edge.depends_on);
    adjacency.set(edge.task_id, targets);
  }
  const pending = [dependency.depends_on];
  const seen = new Set<string>();
  while (pending.length) {
    const taskId = pending.pop()!;
    if (taskId === dependency.task_id) {
      throw new AppError(422, "validation_error", "This dependency would create a cycle");
    }
    if (seen.has(taskId)) continue;
    seen.add(taskId);
    pending.push(...(adjacency.get(taskId) ?? []));
  }
  if (adjacency.get(dependency.task_id)?.includes(dependency.depends_on)) return existing;
  return [...existing, dependency];
}

type Assignment = ProjectPlan["assignments"][number];

export function assignPlannedTask(existing: Assignment[], assignment: Assignment) {
  const groups = new Map<string | null, Assignment[]>();
  for (const item of existing) {
    if (item.task_id === assignment.task_id) continue;
    const group = groups.get(item.sprint_id) ?? [];
    group.push(item);
    groups.set(item.sprint_id, group);
  }
  for (const group of groups.values()) {
    group.sort((left, right) => left.position - right.position || left.task_id.localeCompare(right.task_id));
  }
  const target = groups.get(assignment.sprint_id) ?? [];
  target.splice(assignment.position, 0, assignment);
  groups.set(assignment.sprint_id, target);
  return [...groups.values()].flatMap((group) => group.map((item, position) => ({ ...item, position })));
}
