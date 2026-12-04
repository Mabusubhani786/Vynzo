import type { Types } from "mongoose";
import { ProjectActivity } from "@/schemas/collections/collaboration.schema.ts";
import { ProjectMembership } from "@/schemas/collections/project_membership.schema.ts";
import { ProjectPlanning } from "@/schemas/collections/project_planning.schema.ts";
import { Task } from "@/schemas/collections/task.schema.ts";
import { Team } from "@/schemas/collections/team.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import type { IProject } from "@/schemas/types/project.types.ts";

type ActivityRow = Awaited<ReturnType<typeof findActivity>>[number];

export function findActivity(projectId: string, before?: Types.ObjectId) {
  return ProjectActivity.find({ project_id: projectId, ...(before && { _id: { $lt: before } }) })
    .sort({ _id: -1 }).limit(50).lean().exec();
}

function resourceKind(type: string) {
  if (type.startsWith("task.") || type.startsWith("comment.")) return "task";
  if (type.startsWith("board.")) return "board";
  if (type.startsWith("column.")) return "column";
  if (type.startsWith("team.") || type === "project.teams.changed") return "team";
  if (type === "project.membership.changed") return "member";
  if (type === "project.created" || type === "project.updated" || type === "project.archived") return "project";
  if (type === "planning.save_sprint" || type === "planning.delete_sprint") return "sprint";
  if (type === "planning.save_milestone" || type === "planning.delete_milestone") return "milestone";
  if (type.startsWith("planning.")) return "planning";
  return "resource";
}

type ResourceKind = ReturnType<typeof resourceKind>;

function present(row: ActivityRow, kind: ResourceKind, actorName?: string, label?: string) {
  const { _id, ...fields } = row;
  return {
    ...fields,
    id: _id.toHexString(),
    occurred_at: row.occurred_at.toISOString(),
    actor_name: actorName ?? "Unavailable member",
    resource: { kind, label: label ?? "Unavailable resource", available: Boolean(label) },
  };
}

export function fallbackActivity(rows: ActivityRow[]) {
  return rows.map((row) => present(row, resourceKind(row.type)));
}

export async function describeActivity(project: IProject, rows: ActivityRow[]) {
  const events = rows.map<{ row: ActivityRow; kind: ResourceKind }>((row) => ({ row, kind: resourceKind(row.type) }));
  const resources = (kind: ResourceKind) => events.flatMap((event) => event.kind === kind ? [event.row.resource_id] : []);
  const memberIds = [...new Set([...rows.map((row) => row.actor_id), ...resources("member")])];
  const taskIds = resources("task");
  const teamIds = resources("team").filter((id) => project.team_ids.includes(id));
  const boards = (project.additional_boards ?? []).filter((board) => !board.archived);
  const boardIds = [...boards.map((board) => board.board_id), ...(project.primary_board_id ? [project.primary_board_id] : [])];
  const [workspace, memberships, grants, members, tasks, teams, plan] = await Promise.all([
    Workspace.findOne({ app_name: project.app_name, workspace_id: project.workspace_id, status: "active" })
      .select("owner_member_id").lean().exec(),
    WorkspaceMembership.find({
      app_name: project.app_name, workspace_id: project.workspace_id, member_id: { $in: memberIds }, status: "active",
    }).select("member_id role_code").lean().exec(),
    project.visibility === "private"
      ? ProjectMembership.find({
        app_name: project.app_name, workspace_id: project.workspace_id, project_id: project.project_id, member_id: { $in: memberIds },
        status: "active", explicit_access: true,
      }).select("member_id").lean().exec()
      : [],
    Member.find({ member_id: { $in: memberIds }, is_active: { $ne: false } })
      .select("member_id name").lean().exec(),
    taskIds.length
      ? Task.find({
        app_name: project.app_name, project_id: project.project_id, task_id: { $in: taskIds },
        board_id: { $in: boardIds }, status: "active", deleted_at: null,
      }).select("task_id title").lean().exec()
      : [],
    teamIds.length
      ? Team.find({ app_name: project.app_name, workspace_id: project.workspace_id, team_id: { $in: teamIds }, status: "active" })
        .select("team_id name").lean().exec()
      : [],
    events.some(({ kind }) => kind === "sprint" || kind === "milestone")
      ? ProjectPlanning.findOne({ project_id: project.project_id }).select("sprints milestones").lean().exec()
      : null,
  ]);
  const roles = new Map(memberships.map((member) => [member.member_id, member.role_code]));
  const privateMembers = new Set(grants.map((grant) => grant.member_id));
  const visibleMembers = new Map<string, string>();
  for (const member of members) {
    const role = roles.get(member.member_id);
    const isOwner = member.member_id === workspace?.owner_member_id;
    const hasProject = project.visibility !== "private" || isOwner || role === "OWNER" || role === "ADMIN"
      || member.member_id === project.owner_member_id || privateMembers.has(member.member_id);
    if (workspace && (isOwner || role) && hasProject) visibleMembers.set(member.member_id, member.name || "Member");
  }
  const columns = [...(project.primary_columns ?? []), ...boards.flatMap((board) => board.columns)];
  const labels: Partial<Record<ResourceKind, Map<string, string>>> = {
    project: new Map([[project.project_id, project.name]]),
    planning: new Map([[project.project_id, project.name]]),
    task: new Map(tasks.map(({ task_id, title }) => [task_id, title])),
    board: new Map(boards.map(({ board_id, name }) => [board_id, name])),
    column: new Map(columns.map(({ column_id, name }) => [column_id, name])),
    team: new Map(teams.map(({ team_id, name }) => [team_id, name])),
    member: visibleMembers,
    sprint: new Map(plan?.sprints?.map(({ sprint_id, name }) => [sprint_id, name])),
    milestone: new Map(plan?.milestones?.map(({ milestone_id, name }) => [milestone_id, name])),
  };
  return events.map(({ row, kind }) => present(row, kind, visibleMembers.get(row.actor_id), labels[kind]?.get(row.resource_id)));
}
