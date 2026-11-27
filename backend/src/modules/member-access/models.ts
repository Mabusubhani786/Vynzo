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

export interface IProjectMember {
  workspace_id: string;
  workspace_name: string;
  member_id: string;
  member_name: string;
  project_id: string;
  project_name: string;
}

const projectMemberSchema = new mongoose.Schema<IProjectMember>(
  {
    workspace_id: { type: String, required: true },
    workspace_name: { type: String, required: true },
    member_id: { type: String, required: true },
    member_name: { type: String, required: true },
    project_id: { type: String, required: true },
    project_name: { type: String, required: true },
  },
  { ...opts, collection: "project_member" },
);
projectMemberSchema.index({ member_id: 1, project_id: 1 }, { unique: true });
projectMemberSchema.index({ member_id: 1, workspace_id: 1 });
export const ProjectMember: Model<IProjectMember> =
  (mongoose.models.ProjectMember as Model<IProjectMember>) ||
  mongoose.model<IProjectMember>("ProjectMember", projectMemberSchema);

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
