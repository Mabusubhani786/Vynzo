import mongoose from "mongoose";
import User from "../identity/user.model.ts";
import Workspace from "../identity/workspace.model.ts";
import WorkspaceMembership from "../workspace/workspace-membership.model.ts";
import { Project } from "../domain/models.ts";
import { ProjectMembership, TaskMember, WorkspaceMember } from "./models.ts";

type Session = mongoose.ClientSession | undefined;
type Member = { id: string; name: string };

/** Maps both canonical user_id and Mongo _id to { id: canonical user_id, name }. */
const resolveMembers = async (ids: string[], session: Session): Promise<Map<string, Member>> => {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return new Map();
  const objectIds = unique.filter((id) => mongoose.Types.ObjectId.isValid(id));
  const conditions: Array<Record<string, unknown>> = [{ user_id: { $in: unique } }];
  if (objectIds.length > 0) conditions.push({ _id: { $in: objectIds } });
  let query = User.find({ $or: conditions }).select("user_id name user_name email").lean();
  if (session) query = query.session(session);
  const docs = await query.exec();
  const result = new Map<string, Member>();
  for (const doc of docs) {
    const member: Member = {
      id: String(doc.user_id),
      name: String(doc.name ?? doc.user_name ?? doc.email ?? "Unknown"),
    };
    result.set(String(doc.user_id), member);
    result.set(String(doc._id), member);
  }
  for (const id of unique) if (!result.has(id)) result.set(id, { id, name: "Unknown" });
  return result;
};

const upsert = async <T>(
  model: mongoose.Model<T>,
  filter: Record<string, unknown>,
  value: Record<string, unknown>,
  session: Session,
): Promise<void> => {
  const options = session ? { upsert: true, session } : { upsert: true };
  await model.updateOne(filter as never, { $set: value } as never, options as never).exec();
};

export const syncWorkspaceMember = async (
  input: { workspace_id: string; member_id: string; role_code: string },
  session: Session = undefined,
): Promise<void> => {
  let workspaceQuery = Workspace.findOne({ workspace_id: input.workspace_id }).select("name").lean();
  if (session) workspaceQuery = workspaceQuery.session(session);
  const workspace = await workspaceQuery.exec();
  if (!workspace) return;
  const member = (await resolveMembers([input.member_id], session)).get(input.member_id);
  if (!member) return;
  await upsert(
    WorkspaceMember,
    { workspace_id: input.workspace_id, member_id: member.id },
    {
      workspace_id: input.workspace_id,
      workspace_name: workspace.name,
      member_id: member.id,
      member_name: member.name,
      role_code: input.role_code,
    },
    session,
  );
};

export const syncProjectMembers = async (input: {
  workspace_id: string;
  project_id: string;
  project_name: string;
}): Promise<void> => {
  const memberships = await WorkspaceMembership.find({ workspace_id: input.workspace_id, status: "active" })
    .select("user_id role_code")
    .lean()
    .exec();
  if (memberships.length === 0) return;
  const workspace = await Workspace.findOne({ workspace_id: input.workspace_id }).select("name").lean().exec();
  if (!workspace) return;
  const members = await resolveMembers(
    memberships.map((membership) => membership.user_id),
    undefined,
  );
  for (const membership of memberships) {
    const member = members.get(membership.user_id);
    if (!member) continue;
    await upsert(
      ProjectMembership,
      { app_name: "vynzo", workspace_id: input.workspace_id, project_id: input.project_id, member_id: member.id },
      {
        workspace_id: input.workspace_id,
        workspace_name: workspace.name,
        project_id: input.project_id,
        project_name: input.project_name,
        member_id: member.id,
        member_name: member.name,
        role_code: membership.role_code,
        status: "active",
      },
      undefined,
    );
  }
};

export const syncTaskMembers = async (input: {
  project_id: string;
  task_id: string;
  task_title: string;
  assignee_id?: string | undefined;
  reporter_id: string;
}): Promise<void> => {
  const project = await Project.findOne({ project_id: input.project_id })
    .select("workspace_id")
    .lean()
    .exec();
  if (!project) return;
  const rawIds = [input.reporter_id, ...(input.assignee_id ? [input.assignee_id] : [])];
  const members = await resolveMembers(rawIds, undefined);
  const shared = {
    workspace_id: project.workspace_id,
    project_id: input.project_id,
    task_id: input.task_id,
    task_title: input.task_title,
  };
  await TaskMember.deleteMany({ task_id: input.task_id, relation: "assignee" }).exec();
  const reporter = members.get(input.reporter_id);
  if (reporter) {
    await upsert(
      TaskMember,
      { member_id: reporter.id, task_id: input.task_id, relation: "reporter" },
      { ...shared, member_id: reporter.id, member_name: reporter.name, relation: "reporter" },
      undefined,
    );
  }
  if (input.assignee_id) {
    const assignee = members.get(input.assignee_id);
    if (assignee) {
      await upsert(
        TaskMember,
        { member_id: assignee.id, task_id: input.task_id, relation: "assignee" },
        { ...shared, member_id: assignee.id, member_name: assignee.name, relation: "assignee" },
        undefined,
      );
    }
  }
};

export interface MemberAccessRepository {
  listWorkspaces(memberId: string): Promise<Array<Record<string, unknown>>>;
  listProjects(memberId: string, workspaceId: string): Promise<Array<Record<string, unknown>>>;
  listTasks(memberId: string, projectId: string): Promise<Array<Record<string, unknown>>>;
}

export const mongoMemberAccessRepository: MemberAccessRepository = {
  listWorkspaces: (memberId) =>
    WorkspaceMember.find({ member_id: memberId }).lean().exec() as Promise<Array<Record<string, unknown>>>,
  listProjects: (memberId, workspaceId) =>
    ProjectMembership.find({ member_id: memberId, workspace_id: workspaceId, status: "active" }).lean().exec() as Promise<
      Array<Record<string, unknown>>
    >,
  listTasks: (memberId, projectId) =>
    TaskMember.find({ member_id: memberId, project_id: projectId }).lean().exec() as Promise<
      Array<Record<string, unknown>>
    >,
};
