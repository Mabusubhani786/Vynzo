import mongoose, { type Model } from "mongoose";

const opts = {
  timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
  versionKey: false,
};

export interface IWorkspaceMember {
  workspace_id: string;
  workspace_name: string;
  member_id: string;
  member_name: string;
  role_code: string;
}

const workspaceMemberSchema = new mongoose.Schema<IWorkspaceMember>(
  {
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    role_code: { type: String, required: true },
  },
  { ...opts, collection: "workspace_member" },
);
workspaceMemberSchema.index({ member_id: 1, workspace_id: 1 }, { unique: true });
workspaceMemberSchema.index({ workspace_id: 1 });
export const WorkspaceMember: Model<IWorkspaceMember> =
  (mongoose.models.WorkspaceMember as Model<IWorkspaceMember>) ||
  mongoose.model<IWorkspaceMember>("WorkspaceMember", workspaceMemberSchema);

export interface IProjectMembership {
  app_name: string;
  workspace_id: string;
  workspace_name: string;
  project_id: string;
  project_name: string;
  member_id: string;
  member_name: string;
  role_code: string;
  status: "active" | "removed";
}

const projectMembershipSchema = new mongoose.Schema<IProjectMembership>(
  {
    app_name: { type: String, required: true, default: "vynzo" },
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    project_id: { type: String, required: true },
    project_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    role_code: { type: String, required: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
  },
  { ...opts, collection: "project_membership" },
);
projectMembershipSchema.index({ app_name: 1, workspace_id: 1, project_id: 1, member_id: 1 }, { unique: true });
projectMembershipSchema.index({ project_id: 1, status: 1 });
projectMembershipSchema.index({ member_id: 1, workspace_id: 1 });
export const ProjectMembership: Model<IProjectMembership> =
  (mongoose.models.ProjectMembership as Model<IProjectMembership>) ||
  mongoose.model<IProjectMembership>("ProjectMembership", projectMembershipSchema);

export interface ITaskMember {
  workspace_id: string;
  project_id: string;
  member_id: string;
  member_name: string;
  task_id: string;
  task_title: string;
  relation: "assignee" | "reporter";
}

const taskMemberSchema = new mongoose.Schema<ITaskMember>(
  {
    workspace_id: { type: String, required: true },
    project_id: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    task_id: { type: String, required: true },
    task_title: { type: String, required: true },
    relation: { type: String, enum: ["assignee", "reporter"], required: true },
  },
  { ...opts, collection: "task_member" },
);
taskMemberSchema.index({ member_id: 1, task_id: 1, relation: 1 }, { unique: true });
taskMemberSchema.index({ member_id: 1, project_id: 1 });
export const TaskMember: Model<ITaskMember> =
  (mongoose.models.TaskMember as Model<ITaskMember>) ||
  mongoose.model<ITaskMember>("TaskMember", taskMemberSchema);
