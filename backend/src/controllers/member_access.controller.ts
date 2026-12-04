import RestController from "@/helper/rest.controller.ts";
import projectMembershipController from "./project_membership.controller.ts";
import taskMemberController from "./task_member.controller.ts";
import workspaceMemberController from "./workspace_member.controller.ts";
import { WorkspaceMember } from "@/schemas/collections/workspace_member.schema.ts";
import type { IWorkspaceMember } from "@/schemas/types/workspace_member.types.ts";
import domainController from "./domain.controller.ts";
import workspaceController from "./workspace.controller.ts";

class MemberAccessController extends RestController<IWorkspaceMember, Partial<IWorkspaceMember>> {
  protected override readonly model = WorkspaceMember;

  constructor() {
    super({
      tableName: "workspace_member",
      schema: "workspace_member",
      lookupID: "member_id",
    });
  }

  async listWorkspaces(memberId: string) {
    const [source, rows] = await Promise.all([
      workspaceController.listWorkspaces({ member_id: memberId, email: "" }),
      workspaceMemberController.listWorkspacesForMember(memberId),
    ]);
    const visible = new Map(source.filter((workspace) => workspace.status === "active").map((workspace) => [workspace.workspace_id, workspace]));
    return rows.flatMap((row) => {
      const workspace = visible.get(row.workspace_id as string);
      return workspace ? [{ ...row, workspace_name: workspace.name }] : [];
    });
  }

  async listProjects(memberId: string, workspaceId: string) {
    const projects = await domainController.listProjects({ member_id: memberId, email: "" }, workspaceId);
    const visible = new Set(projects.map((project) => project.project_id));
    const rows = await projectMembershipController.listProjectsForMember(memberId, workspaceId);
    return rows.filter((row) => visible.has(row.project_id as string));
  }

  async listTasks(memberId: string, projectId: string) {
    const tasks = await domainController.listTasks({ member_id: memberId, email: "" }, projectId);
    const visible = new Map(tasks.map((task) => [task.task_id, task]));
    const rows = await taskMemberController.listTasksForMember(memberId, projectId);
    return rows.flatMap((row) => {
      const task = visible.get(row.task_id as string);
      const participant = row.relation === "assignee" ? task?.assignee_id : task?.reporter_id;
      return task && participant === memberId ? [{ ...row, task_title: task.title }] : [];
    });
  }
}

export default new MemberAccessController();
