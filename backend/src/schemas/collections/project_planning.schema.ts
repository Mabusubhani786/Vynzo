import { model, Schema } from "mongoose";
import type { ProjectPlan } from "@/controllers/planning.contract.ts";
import { collectionOptions } from "./collection_options.ts";

type PlanningRecord = ProjectPlan & { project_id: string };

const sprint = new Schema<ProjectPlan["sprints"][number]>({
  sprint_id: { type: String, required: true },
  name: { type: String, required: true },
  start: { type: String, required: true },
  end: { type: String, required: true },
  status: { type: String, enum: ["planned", "active", "completed"], required: true },
}, { _id: false });
const milestone = new Schema<ProjectPlan["milestones"][number]>({
  milestone_id: { type: String, required: true },
  name: { type: String, required: true },
  date: { type: String, required: true },
}, { _id: false });
const assignment = new Schema<ProjectPlan["assignments"][number]>({
  task_id: { type: String, required: true },
  sprint_id: { type: String, default: null },
  position: { type: Number, required: true },
}, { _id: false });
const estimate = new Schema<ProjectPlan["estimates"][number]>({
  task_id: { type: String, required: true },
  hours: { type: Number, required: true },
}, { _id: false });
const dependency = new Schema<ProjectPlan["dependencies"][number]>({
  task_id: { type: String, required: true },
  depends_on: { type: String, required: true },
}, { _id: false });
const capacity = new Schema<ProjectPlan["capacity"][number]>({
  team_id: { type: String, required: true },
  hours: { type: Number, required: true },
}, { _id: false });

const planningSchema = new Schema<PlanningRecord>({
  project_id: { type: String, required: true, unique: true },
  revision: { type: Number, default: 0 },
  sprints: { type: [sprint], default: [] },
  milestones: { type: [milestone], default: [] },
  assignments: { type: [assignment], default: [] },
  estimates: { type: [estimate], default: [] },
  dependencies: { type: [dependency], default: [] },
  capacity: { type: [capacity], default: [] },
}, { ...collectionOptions, collection: "project_planning" });

export const ProjectPlanning = model("ProjectPlanning", planningSchema);
