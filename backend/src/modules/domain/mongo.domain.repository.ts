import { Board, Column, Project, Task, Team } from "./models.ts";
import type {
  BoardRecord,
  ColumnRecord,
  DomainRepository,
  ProjectRecord,
  TaskRecord,
  TeamRecord,
} from "./types.ts";

const project = (doc: Record<string, unknown>): ProjectRecord => doc as unknown as ProjectRecord;
const team = (doc: Record<string, unknown>): TeamRecord => doc as unknown as TeamRecord;
const board = (doc: Record<string, unknown>): BoardRecord => doc as unknown as BoardRecord;
const column = (doc: Record<string, unknown>): ColumnRecord => doc as unknown as ColumnRecord;
const task = (doc: Record<string, unknown>): TaskRecord => doc as unknown as TaskRecord;

export const mongoDomainRepository: DomainRepository = {
  createProject: async (input) => {
    const doc = await Project.create({ ...input, status: "active", team_ids: [] });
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
  createBoard: async (input) => {
    const doc = await Board.create({ ...input, type: input.type ?? "primary" });
    return board(doc.toObject() as Record<string, unknown>);
  },
  findBoard: async (board_id) => {
    const doc = await Board.findOne({ board_id }).lean().exec();
    return doc ? board(doc as Record<string, unknown>) : null;
  },
  listColumns: async (board_id) => {
    const docs = await Column.find({ board_id }).sort({ position: 1 }).lean().exec();
    return docs.map((doc) => column(doc as Record<string, unknown>));
  },
  findColumn: async (column_id) => {
    const doc = await Column.findOne({ column_id }).lean().exec();
    return doc ? column(doc as Record<string, unknown>) : null;
  },
  createColumn: async (input) => {
    const doc = await Column.create(input);
    return column(doc.toObject() as Record<string, unknown>);
  },
  updateColumn: async (column_id, patch) => {
    const doc = await Column.findOneAndUpdate({ column_id }, { $set: patch }, { new: true, lean: true }).exec();
    return doc ? column(doc as Record<string, unknown>) : null;
  },
  deleteColumn: async (column_id) => {
    await Column.deleteOne({ column_id }).exec();
  },
  countTasksInColumn: async (column_id) => Task.countDocuments({ column_id, deleted_at: null }).exec(),
  createTask: async (input) => {
    const doc = await Task.create({
      ...input,
      labels: input.labels ?? [],
      position: input.position ?? 0,
      version: 1,
      status: "active",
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
    return doc ? task(doc as Record<string, unknown>) : null;
  },
  deleteTask: async (task_id) => {
    await Task.updateOne({ task_id }, { $set: { deleted_at: new Date(), status: "archived" } }).exec();
  },
};
