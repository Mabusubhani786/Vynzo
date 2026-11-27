import mongoose, { type Model } from "mongoose";
import type { IProject, ProjectRecord } from "@/schemas/types/project.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { syncProjectMembers } from "./project-membership.schema.ts";
import { Workspace } from "./workspace.schema.ts";

export const projectSchema = new mongoose.Schema<IProject>(
  {
    project_id: { type: String, required: true },
    app_name: { type: String, default: "vynzo" },
    workspace_id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    visibility: { type: String, enum: ["private", "workspace"], default: "workspace" },
    start_date: { type: Date },
    target_date: { type: Date },
    owner_user_id: { type: String, required: true },
    team_ids: { type: [String], default: [] },
    primary_board_id: { type: String },
  },
  { ...collectionOptions, collection: "project" },
);

projectSchema.index({ app_name: 1, project_id: 1 }, { unique: true });
projectSchema.index({ workspace_id: 1, status: 1 });

export const Project: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) || mongoose.model<IProject>("Project", projectSchema);

const project = (doc: Record<string, unknown>): ProjectRecord => doc as unknown as ProjectRecord;

export const createProject = async (
  input: Omit<ProjectRecord, "status" | "team_ids">,
): Promise<ProjectRecord> => {
  const doc = await Project.create({ ...input, status: "active", team_ids: [] });
  await Workspace.updateOne(
    { workspace_id: input.workspace_id },
    { $inc: { total_projects: 1 } },
  ).exec();
  await syncProjectMembers({
    workspace_id: input.workspace_id,
    project_id: input.project_id,
    project_name: input.name,
  });
  return project(doc.toObject() as Record<string, unknown>);
};

export const findProject = async (project_id: string): Promise<ProjectRecord | null> => {
  const doc = await Project.findOne({ project_id }).lean().exec();
  return doc ? project(doc as Record<string, unknown>) : null;
};

export const listProjects = async (workspace_id: string): Promise<ProjectRecord[]> => {
  const docs = await Project.find({ workspace_id, status: "active" }).lean().exec();
  return docs.map((doc) => project(doc as Record<string, unknown>));
};

export const updateProject = async (
  project_id: string,
  patch: Partial<
    Pick<
      ProjectRecord,
      "name" | "description" | "status" | "visibility" | "target_date" | "primary_board_id"
    >
  >,
): Promise<ProjectRecord | null> => {
  const doc = await Project.findOneAndUpdate({ project_id }, { $set: patch }, { new: true, lean: true }).exec();
  return doc ? project(doc as Record<string, unknown>) : null;
};

export const addProjectTeam = async (project_id: string, team_id: string): Promise<void> => {
  await Project.updateOne({ project_id, team_ids: { $ne: team_id } }, { $push: { team_ids: team_id } }).exec();
};

export const removeProjectTeam = async (project_id: string, team_id: string): Promise<void> => {
  await Project.updateOne({ project_id }, { $pull: { team_ids: team_id } }).exec();
};
