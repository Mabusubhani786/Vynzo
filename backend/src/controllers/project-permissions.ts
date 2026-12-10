import type { Prisma } from "@prisma/client";
import { AppError } from "@/shared/errors/index.ts";

const workspaceManagers = ["OWNER", "ADMIN"];
export const managerRoles = [...workspaceManagers, "PROJECT_MANAGER"];
export const writerRoles = [...managerRoles, "MEMBER", "EMPLOYEE", "PROJECT_MEMBER"];

export function projectPrivileges(
  project: { owner_member_id: string; visibility: string; custom_roles?: { role_id: string; permissions: string[] }[] },
  memberId: string,
  workspaceRole: string,
  explicitRole: string | undefined,
) {
  const ownerOrAdmin = workspaceManagers.includes(workspaceRole) || project.owner_member_id === memberId;
  if (project.visibility === "private" && !ownerOrAdmin && explicitRole === undefined) {
    throw new AppError(404, "not_found", "Project not found");
  }
  const canManage = ownerOrAdmin || explicitRole === "PROJECT_MANAGER" ||
    (project.visibility !== "private" && workspaceRole === "PROJECT_MANAGER");
  const projectRole = explicitRole ?? workspaceRole;
  const permissions = project.custom_roles?.find(({ role_id }) => role_id === projectRole)?.permissions ?? [];
  const workspaceWriter = writerRoles.includes(workspaceRole);
  return {
    can_manage: canManage,
    can_write: canManage || (workspaceWriter && (writerRoles.includes(projectRole) || permissions.includes("write_tasks"))),
    can_delete_tasks: canManage || (workspaceWriter && permissions.includes("delete_tasks")),
    can_manage_columns: canManage || (workspaceWriter && permissions.includes("manage_columns")),
  };
}

export async function prismaProjectAccess(tx: Prisma.TransactionClient, project_id: string, member_id: string) {
  const app_name = "vynzo";
  const project = await tx.project.findUnique({
    where: { app_name_project_id: { app_name, project_id }, status: "active" },
    select: { id: true, workspace_id: true, owner_member_id: true, visibility: true, custom_roles: true, team_ids: true },
  });
  if (!project) throw new AppError(404, "not_found", "Project not found");

  const { workspace_id } = project;
  const workspace = await tx.workspace.findUnique({
    where: { app_name_workspace_id: { app_name, workspace_id }, status: "active" },
    select: { owner_member_id: true },
  });
  if (!workspace) throw new AppError(404, "not_found", "Workspace not found");
  const membership = workspace.owner_member_id === member_id ? { role_code: "OWNER" } :
    await tx.workspaceMembership.findFirst({
      where: { workspace_id, member_id, status: "active" }, select: { role_code: true },
    });
  if (!membership) throw new AppError(404, "not_found", "Workspace not found");
  const grant = await tx.projectMembership.findFirst({
    where: { project_id, member_id, status: "active", explicit_access: true }, select: { role_code: true },
  });
  return { project, ...projectPrivileges(project, member_id, membership.role_code, grant?.role_code) };
}

export async function lockProjectForPrisma(tx: Prisma.TransactionClient, id: string) {
  await tx.project.update({ where: { id, status: "active" }, data: { board_revision: { increment: 1 } } });
}
