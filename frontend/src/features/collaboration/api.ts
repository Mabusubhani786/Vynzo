import { request, requestWithHeaders } from "@/lib/api";

export interface Comment {
  id: string;
  comment_id: string;
  author_id: string;
  author_name: string;
  content: string;
  created_date: string;
}

export interface Activity {
  id: string;
  event_id: string;
  type: string;
  occurred_at: string;
  project_id?: string;
  actor_name?: string;
  resource_id?: string;
  resource?: { kind: string; label: string; available: boolean };
}

export type Notification = {
  notification_id: string;
  workspace_id: string;
  title: string;
  read_at: string | null;
  created_date: string;
} & (
  | { kind: "task"; project_id: string; task_id: string }
  | { kind: "workspace_invitation"; invitation_id: string }
  | { kind: "team_invitation"; invitation_id: string; project_id: string; team_id: string }
);

interface SummaryTask {
  task_id: string;
  project_id: string;
  title: string;
}

export interface Dashboard {
  workspaces: { workspace_id: string; name: string; status: string }[];
  projects: { project_id: string; workspace_id: string; name: string; total: number; completed: number }[];
  taskCount: number;
  completedCount: number;
  overdueCount: number;
  dueDateCutoff: string;
  statusBuckets: {
    project_id: string;
    board_id: string;
    column_id: string;
    name: string;
    completed: boolean;
    count: number;
  }[];
  activity: Activity[];
  myTasks: SummaryTask[];
  overdueTasks: SummaryTask[];
  recentTasks: SummaryTask[];
}

export const comments = (taskId: string, before?: string) => request<Comment[]>(
  `/api/v1/tasks/${taskId}/comments${before ? `?before=${encodeURIComponent(before)}` : ""}`,
);
export const saveComment = (taskId: string, content: string, commentId?: string) => request<Comment>(
  `/api/v1/tasks/${taskId}/comments${commentId ? `/${commentId}` : ""}`,
  { method: commentId ? "PATCH" : "POST", body: JSON.stringify({ content }) },
);
export const deleteComment = (taskId: string, commentId: string) => request<null>(
  `/api/v1/tasks/${taskId}/comments/${commentId}`, { method: "DELETE" },
);
export const projectActivity = (projectId: string, before?: string) => request<Activity[]>(
  `/api/v1/projects/${projectId}/activity${before ? `?before=${encodeURIComponent(before)}` : ""}`,
);
export async function notifications(before?: string) {
  const path = "/api/v1/notifications";
  const { data, headers } = await requestWithHeaders<Notification[]>(
    before ? `${path}?before=${encodeURIComponent(before)}` : path,
  );
  const next = headers.get("Link")?.match(/^<\/api\/v1\/notifications\?before=([a-f\d]{24})>;\s*rel="next"$/i)?.[1];
  return { items: data, next };
}
export const readNotification = (id: string) => request<null>(
  `/api/v1/notifications/${id}/read`, { method: "PATCH" },
);
export const dashboard = () => request<Dashboard>("/api/v1/dashboard");

export const acceptTeamInvitation = (id: string) => request<{
  workspace_id: string;
  project_id: string;
  team_id: string;
}>(`/api/v1/team-invitations/${encodeURIComponent(id)}/accept`, { method: "POST" });
