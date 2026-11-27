import Workspace from "../identity/workspace.model.ts";
import { syncProjectMembers, syncTaskMembers } from "../member-access/repository.ts";
import { Project, Task, Team } from "./models.ts";
import type {
  DomainRepository,
  ProjectRecord,
  TaskRecord,
  TeamRecord,
} from "./types.ts";

const project = (doc: Record<string, unknown>): ProjectRecord => doc as unknown as ProjectRecord;
const team = (doc: Record<string, unknown>): TeamRecord => doc as unknown as TeamRecord;
const task = (doc: Record<string, unknown>): TaskRecord => doc as unknown as TaskRecord;

export const mongoDomainRepository: DomainRepository = {
  createProject: async (input) => {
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
  },
  findProject: async (project_id) => {
    const doc = await Project.findOne({ project_id }).lean().exec();
    return doc ? project(doc as Record<string, unknown>) : null;
  },
  listProjects: async (workspace_id) => {
    const docs = await Project.find({ workspace_id, status: "active" }).lean().exec();
    return docs.map((doc) => project(doc as Record<string, unknown>));
  },
  updateProject: async (project_id, patch) => {
    const doc = await Project.findOneAndUpdate({ project_id }, { $set: patch }, { new: true, lean: true }).exec();
    return doc ? project(doc as Record<string, unknown>) : null;
  },
  createTeam: async (input) => {
    const doc = await Team.create({ ...input, status: "active", member_ids: [] });
    return team(doc.toObject() as Record<string, unknown>);
  },
  findTeam: async (team_id) => {
    const doc = await Team.findOne({ team_id }).lean().exec();
    return doc ? team(doc as Record<string, unknown>) : null;
  },
  listTeams: async (workspace_id) => {
    const docs = await Team.find({ workspace_id, status: "active" }).lean().exec();
    return docs.map((doc) => team(doc as Record<string, unknown>));
  },
  updateTeam: async (team_id, patch) => {
    const doc = await Team.findOneAndUpdate({ team_id }, { $set: patch }, { new: true, lean: true }).exec();
    return doc ? team(doc as Record<string, unknown>) : null;
  },
  addTeamMember: async (team_id, user_id, role) => {
    await Team.updateOne(
      { team_id, "member_ids.user_id": user_id },
      { $set: { "member_ids.$.role": role } },
    ).exec();
    await Team.updateOne(
      { team_id, "member_ids.user_id": { $ne: user_id } },
      { $push: { member_ids: { user_id, role } } },
    ).exec();
  },
  removeTeamMember: async (team_id, user_id) => {
    await Team.updateOne({ team_id }, { $pull: { member_ids: { user_id } } }).exec();
  },
  listTeamMembers: async (team_id) => {
    const doc = await Team.findOne({ team_id }).lean().exec();
    return doc ? (doc.member_ids as TeamRecord["member_ids"]) : [];
  },
  addProjectTeam: async (project_id, team_id) => {
    await Project.updateOne({ project_id, team_ids: { $ne: team_id } }, { $push: { team_ids: team_id } }).exec();
  },
  removeProjectTeam: async (project_id, team_id) => {
    await Project.updateOne({ project_id }, { $pull: { team_ids: team_id } }).exec();
  },
  createTask: async (input) => {
    const doc = await Task.create({
      ...input,
      labels: input.labels ?? [],
      position: input.position ?? 0,
      version: 1,
      status: "active",
    });
    await syncTaskMembers({
      project_id: input.project_id,
      task_id: input.task_id,
      task_title: input.title,
      ...(input.assignee_id ? { assignee_id: input.assignee_id } : {}),
      reporter_id: input.reporter_id,
    });
    return task(doc.toObject() as Record<string, unknown>);
  },
  findTask: async (task_id) => {
    const doc = await Task.findOne({ task_id }).lean().exec();
    return doc ? task(doc as Record<string, unknown>) : null;
  },
  listTasks: async (project_id) => {
    const docs = await Task.find({ project_id, deleted_at: null }).lean().exec();
    return docs.map((doc) => task(doc as Record<string, unknown>));
  },
  updateTask: async (task_id, patch) => {
    const doc = await Task.findOneAndUpdate({ task_id }, { $set: patch }, { new: true, lean: true }).exec();
    if (!doc) return null;
    await syncTaskMembers({
      project_id: doc.project_id,
      task_id: doc.task_id,
      task_title: doc.title,
      ...(doc.assignee_id ? { assignee_id: doc.assignee_id } : {}),
      reporter_id: doc.reporter_id,
    });
    return task(doc as Record<string, unknown>);
  },
  deleteTask: async (task_id) => {
    await Task.updateOne({ task_id }, { $set: { deleted_at: new Date(), status: "archived" } }).exec();
  },
};
