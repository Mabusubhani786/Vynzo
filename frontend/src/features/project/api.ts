import type { Activity } from "@/features/collaboration/api.ts"
import { request } from "@/lib/api.ts"

export interface Project {
  project_id: string
  workspace_id: string
  name: string
  description?: string
  status: string
  visibility?: "workspace" | "private"
  start_date?: string | null
  target_date?: string | null
  owner_member_id: string
  team_ids: string[]
  primary_board_id?: string
}

export interface Column {
  column_id: string
  board_id: string
  project_id: string
  name: string
  position: number
  is_done: boolean
}

export type ProjectAccessRole = "PROJECT_MANAGER" | "MEMBER" | "VIEWER"

export interface ProjectGrant {
  member_id: string
  member_name: string
  role_code: string
}

export const projectPermissions = [
  "write_tasks",
  "delete_tasks",
  "manage_columns",
] as const
export type ProjectPermission = (typeof projectPermissions)[number]
export interface ProjectRole {
  role_id: string
  name: string
  permissions: ProjectPermission[]
}
export interface ProjectBoardSummary {
  board_id: string
  name: string
  is_primary: boolean
}

export type TeamRole = "TEAM_LEAD" | "TEAM_MEMBER"

export interface Team {
  team_id: string
  workspace_id: string
  project_id?: string
  name: string
  description?: string
  status: string
  member_ids: Array<{ member_id: string; role: TeamRole }>
}

export const priorities = ["low", "medium", "high", "critical"] as const
export type Priority = (typeof priorities)[number]

export interface Task {
  task_id: string
  project_id: string
  board_id?: string
  column_id: string
  team_id: string
  title: string
  description?: string
  priority: Priority
  labels?: string[]
  assignee_id?: string | null
  due_date?: string | null
  start_date?: string | null
  parent_task_id?: string | null
  reporter_id: string
  position: number
  version: number
}

export interface BoardSnapshot {
  board: { board_id: string; project_id: string; name: string }
  columns: Column[]
  teams: Team[]
  tasks: Task[]
  can_manage: boolean
  can_write: boolean
  can_delete_tasks: boolean
  can_manage_columns: boolean
}

export type ProjectInput = Pick<
  Project,
  "name" | "description" | "visibility" | "start_date" | "target_date"
>
export type ProjectCreateInput = ProjectInput &
  ({ initial_team_name: string } | { initial_team_id: string })
export type TaskInput = Pick<
  Task,
  | "column_id"
  | "team_id"
  | "title"
  | "description"
  | "assignee_id"
  | "due_date"
  | "start_date"
  | "labels"
> & {
  priority?: Priority
}

const projectPath = (projectId: string) =>
  `/api/v1/projects/${encodeURIComponent(projectId)}`
const taskPath = (taskId: string) =>
  `/api/v1/tasks/${encodeURIComponent(taskId)}`
const teamPath = (teamId: string) =>
  `/api/v1/teams/${encodeURIComponent(teamId)}`
const columnPath = (columnId: string) =>
  `/api/v1/columns/${encodeURIComponent(columnId)}`
const workspacePath = (workspaceId: string) =>
  `/api/v1/workspaces/${encodeURIComponent(workspaceId)}`

const json = (method: "POST" | "PATCH" | "PUT", body: object): RequestInit => ({
  method,
  body: JSON.stringify(body),
})
const remove: RequestInit = { method: "DELETE" }

export const listProjects = (workspaceId: string) =>
  request<Project[]>(`${workspacePath(workspaceId)}/projects`)

export const createProject = (workspaceId: string, input: ProjectCreateInput) =>
  request<Project>(
    `${workspacePath(workspaceId)}/projects`,
    json("POST", input)
  )

export const getProject = (projectId: string) =>
  request<Project>(projectPath(projectId))

export const updateProject = (
  projectId: string,
  input: Partial<ProjectInput>
) => request<Project>(projectPath(projectId), json("PATCH", input))

export const archiveProject = (projectId: string) =>
  request<Project>(projectPath(projectId), remove)

export const listProjectGrants = (projectId: string) =>
  request<ProjectGrant[]>(`${projectPath(projectId)}/members`)

export const grantProjectAccess = (
  projectId: string,
  memberId: string,
  role: string
) =>
  request<null>(
    `${projectPath(projectId)}/members/${encodeURIComponent(memberId)}`,
    json("PUT", { role })
  )

export const revokeProjectAccess = (projectId: string, memberId: string) =>
  request<null>(
    `${projectPath(projectId)}/members/${encodeURIComponent(memberId)}`,
    remove
  )

export const getBoard = (projectId: string, boardId?: string) =>
  request<BoardSnapshot>(
    boardId
      ? `${projectPath(projectId)}/boards/${encodeURIComponent(boardId)}`
      : `${projectPath(projectId)}/board`
  )

export const listBoards = (projectId: string) =>
  request<ProjectBoardSummary[]>(`${projectPath(projectId)}/boards`)

export const createBoard = (projectId: string, name: string) =>
  request<ProjectBoardSummary>(
    `${projectPath(projectId)}/boards`,
    json("POST", { name })
  )

export const renameBoard = (projectId: string, boardId: string, name: string) =>
  request<ProjectBoardSummary>(
    `${projectPath(projectId)}/boards/${encodeURIComponent(boardId)}`,
    json("PATCH", { name })
  )

export const archiveBoard = (projectId: string, boardId: string) =>
  request<null>(
    `${projectPath(projectId)}/boards/${encodeURIComponent(boardId)}`,
    remove
  )

export const listProjectRoles = (projectId: string) =>
  request<ProjectRole[]>(`${projectPath(projectId)}/roles`)

export const saveProjectRole = (
  projectId: string,
  input: Pick<ProjectRole, "name" | "permissions">,
  roleId?: string
) =>
  roleId
    ? request<ProjectRole>(
        `${projectPath(projectId)}/roles/${encodeURIComponent(roleId)}`,
        json("PATCH", input)
      )
    : request<ProjectRole>(
        `${projectPath(projectId)}/roles`,
        json("POST", input)
      )

export const deleteProjectRole = (projectId: string, roleId: string) =>
  request<null>(
    `${projectPath(projectId)}/roles/${encodeURIComponent(roleId)}`,
    remove
  )

export const createColumn = (
  projectId: string,
  name: string,
  is_done: boolean,
  board_id: string
) =>
  request<Column>(
    `${projectPath(projectId)}/columns`,
    json("POST", { name, is_done, board_id })
  )

export const updateColumn = (
  columnId: string,
  name: string,
  is_done: boolean
) => request<Column>(columnPath(columnId), json("PATCH", { name, is_done }))

export const reorderColumn = (columnId: string, position: number) =>
  request<Column>(
    `${columnPath(columnId)}/reorder`,
    json("PATCH", { position })
  )

export const deleteColumn = (columnId: string) =>
  request<null>(columnPath(columnId), remove)

export const createTask = (projectId: string, input: TaskInput) =>
  request<Task>(`${projectPath(projectId)}/tasks`, json("POST", input))

export const getTask = (taskId: string) => request<Task>(taskPath(taskId))

export const updateTask = (
  taskId: string,
  input: Omit<TaskInput, "column_id"> & { expected_version: number }
) => request<Task>(taskPath(taskId), json("PATCH", input))

export const moveTask = (
  taskId: string,
  column_id: string,
  position: number,
  expected_version: number
) =>
  request<Task>(
    `${taskPath(taskId)}/move`,
    json("PATCH", { column_id, position, expected_version })
  )

export const deleteTask = (taskId: string) =>
  request<null>(taskPath(taskId), remove)

export const listWorkspaceTeams = (workspaceId: string) =>
  request<Team[]>(`${workspacePath(workspaceId)}/teams`)

export const createTeam = (workspaceId: string, name: string, description?: string) =>
  request<Team>(`${workspacePath(workspaceId)}/teams`, json("POST", { name, description }))

export const renameTeam = (teamId: string, name: string, description?: string) =>
  request<Team>(teamPath(teamId), json("PATCH", { name, description }))

export const archiveTeam = (teamId: string) =>
  request<null>(teamPath(teamId), remove)

export const listProjectTeams = (projectId: string) =>
  request<Team[]>(`${projectPath(projectId)}/teams`)

export const createProjectTeam = (projectId: string, name: string, description?: string) =>
  request<Team>(`${projectPath(projectId)}/teams`, json("POST", { name, description }))

export interface PendingTeamInvitation {
  invitation_id: string
  invited_member_id: string
  email: string
  expires_at: string
}

const teamInvitationsPath = (projectId: string, teamId: string) =>
  `${projectPath(projectId)}/teams/${encodeURIComponent(teamId)}/invitations`

export const listTeamInvitations = (projectId: string, teamId: string) =>
  request<{ pending: PendingTeamInvitation[]; eligible_member_ids?: string[] }>(teamInvitationsPath(projectId, teamId))

export const inviteTeamMember = (projectId: string, teamId: string, memberId: string) =>
  request(teamInvitationsPath(projectId, teamId), json("POST", { member_id: memberId }))

export const cancelTeamInvitation = (projectId: string, teamId: string, invitationId: string) =>
  request<null>(`${teamInvitationsPath(projectId, teamId)}/${encodeURIComponent(invitationId)}`, remove)

export const detachTeam = (projectId: string, teamId: string) =>
  request<Project>(
    `${projectPath(projectId)}/teams/${encodeURIComponent(teamId)}`,
    remove
  )

export const addTeamMember = (
  teamId: string,
  member_id: string,
  role: TeamRole
) =>
  request<Team>(`${teamPath(teamId)}/members`, json("POST", { member_id, role }))

export const removeTeamMember = (teamId: string, memberId: string) =>
  request<null>(`${teamPath(teamId)}/members/${memberId}`, remove)

export interface WorkItem {
  task_id: string
  project_id: string
  project_name: string
  board_id: string
  title: string
  column_name: string
  parent_title?: string
  assignee_id?: string
  due_date?: string
  completed: boolean
  leaf: boolean
  overdue: boolean
}

export interface ProjectOverview {
  project: Project
  statusBuckets: { board_id: string; board_name: string; column_id: string; name: string; count: number }[]
  total: number
  completed: number
  overdueCount: number
  overdue: WorkItem[]
  recent: WorkItem[]
  activity: Activity[]
}

export const getProjectOverview = (projectId: string) =>
  request<ProjectOverview>(`${projectPath(projectId)}/overview`)

export const getTeamWork = (workspaceId: string, teamId: string, filters: URLSearchParams) =>
  request<{ tasks: WorkItem[]; total: number; completed: number; next: string | null }>(
    `${workspacePath(workspaceId)}/teams/${encodeURIComponent(teamId)}/work?${filters}`
  )


export const getProjectCapabilities = (workspaceId: string) =>
  request<{ can_create: boolean }>(`${workspacePath(workspaceId)}/project-capabilities`)
