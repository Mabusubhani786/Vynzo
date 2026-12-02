import { request } from "@/lib/api.ts";
import type { ProductivityColumn, ProductivityTask } from "./api.ts";

export type Sprint = {
  sprint_id: string;
  name: string;
  start: string;
  end: string;
  status: "planned" | "active" | "completed";
};
export type Milestone = { milestone_id: string; name: string; date: string };
export type Assignment = { task_id: string; sprint_id: string | null; position: number };
export type Dependency = { task_id: string; depends_on: string };
export type Estimate = { task_id: string; hours: number };
export type Capacity = { team_id: string; hours: number };
export type PlanningTask = Omit<ProductivityTask, "version">;

export interface Plan {
  revision: number;
  sprints: Sprint[];
  milestones: Milestone[];
  assignments: Assignment[];
  dependencies: Dependency[];
  estimates: Estimate[];
  capacity: Capacity[];
}

export interface PlanningSnapshot {
  plan: Plan;
  tasks: PlanningTask[];
  columns: ProductivityColumn[];
}

export type PlanningChange =
  | { action: "save_sprint"; sprint: Sprint }
  | { action: "delete_sprint"; sprint_id: string }
  | { action: "save_milestone"; milestone: Milestone }
  | { action: "delete_milestone"; milestone_id: string }
  | { action: "assign_task"; assignment: Assignment }
  | { action: "add_dependency" | "remove_dependency"; dependency: Dependency }
  | { action: "estimate_task"; estimate: Estimate }
  | { action: "set_capacity"; capacity: Capacity };

const path = (projectId: string) => `/api/v1/projects/${encodeURIComponent(projectId)}/planning`;

export const getPlanning = (projectId: string) => request<PlanningSnapshot>(path(projectId));
export const updatePlanning = (projectId: string, revision: number, change: PlanningChange) =>
  request<Plan>(path(projectId), {
    method: "PATCH",
    body: JSON.stringify({ expected_revision: revision, change }),
  });
