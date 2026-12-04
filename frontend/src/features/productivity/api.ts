import { request, requestBlob } from "@/lib/api.ts";

export interface ProductivityTask {
  task_id: string;
  board_id?: string;
  title: string;
  column_id: string;
  team_id: string;
  version: number;
  priority: string;
  parent_task_id?: string | null;
  start_date?: string | null;
  due_date?: string | null;
  assignee_id?: string | null;
}

export interface ProductivityColumn {
  column_id: string;
  name: string;
  is_done?: boolean;
}

export interface ProductivityTeam {
  team_id: string;
  name: string;
}

export interface ChecklistItem {
  item_id: string;
  title: string;
  done: boolean;
}

export interface TaskAttachment {
  attachment_id: string;
  name: string;
  size: number;
  content_type: string;
  can_delete: boolean;
}

export interface WorkFilters {
  q?: string;
  team_id?: string;
  column_id?: string;
  priority?: "low" | "medium" | "high" | "critical";
  assignee_id?: string;
  due?: "overdue" | "scheduled" | "unscheduled";
}

export interface SavedView {
  view_id: string;
  name: string;
  filters: WorkFilters;
}

export interface MentionableMember {
  member_id: string;
  name: string;
}

const taskPath = (taskId: string) => `/api/v1/tasks/${encodeURIComponent(taskId)}`;
const projectPath = (projectId: string) => `/api/v1/projects/${encodeURIComponent(projectId)}`;

const json = (method: "POST" | "PATCH", input: object) => ({
  method,
  body: JSON.stringify(input),
});

export const listSubtasks = (taskId: string) =>
  request<ProductivityTask[]>(`${taskPath(taskId)}/subtasks`);
export const createSubtask = (taskId: string, input: { title: string; team_id: string }) =>
  request<ProductivityTask>(`${taskPath(taskId)}/subtasks`, json("POST", input));

export const listChecklist = (taskId: string) =>
  request<ChecklistItem[]>(`${taskPath(taskId)}/checklist`);
export const createChecklistItem = (taskId: string, title: string) =>
  request<ChecklistItem>(`${taskPath(taskId)}/checklist`, json("POST", { title }));
export const toggleChecklistItem = (taskId: string, itemId: string, done: boolean) =>
  request<ChecklistItem>(`${taskPath(taskId)}/checklist/${encodeURIComponent(itemId)}`, json("PATCH", { done }));
export const deleteChecklistItem = (taskId: string, itemId: string) =>
  request<null>(`${taskPath(taskId)}/checklist/${encodeURIComponent(itemId)}`, { method: "DELETE" });

export const listAttachments = (taskId: string) =>
  request<TaskAttachment[]>(`${taskPath(taskId)}/attachments`);

export async function uploadAttachment(taskId: string, file: File) {
  if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file up to 2 MB.");
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read the selected file."));
    reader.onload = () => {
      if (typeof reader.result !== "string") return reject(new Error("Unable to read the selected file."));
      const encoded = reader.result.split(",")[1];
      if (!encoded) return reject(new Error("Choose a nonempty file."));
      resolve(encoded);
    };
    reader.readAsDataURL(file);
  });
  return request<TaskAttachment>(
    `${taskPath(taskId)}/attachments`,
    json("POST", { name: file.name, content_type: file.type, data }),
  );
}

export const downloadAttachment = (taskId: string, attachmentId: string) =>
  requestBlob(`${taskPath(taskId)}/attachments/${encodeURIComponent(attachmentId)}`);
export const deleteAttachment = (taskId: string, attachmentId: string) =>
  request<null>(`${taskPath(taskId)}/attachments/${encodeURIComponent(attachmentId)}`, { method: "DELETE" });

export const listSavedViews = (projectId: string) =>
  request<SavedView[]>(`${projectPath(projectId)}/saved-views`);
export const saveView = (projectId: string, name: string, filters: WorkFilters, viewId?: string) =>
  request<SavedView>(
    `${projectPath(projectId)}/saved-views${viewId ? `/${encodeURIComponent(viewId)}` : ""}`,
    json(viewId ? "PATCH" : "POST", { name, filters }),
  );
export const deleteSavedView = (projectId: string, viewId: string) =>
  request<null>(`${projectPath(projectId)}/saved-views/${encodeURIComponent(viewId)}`, { method: "DELETE" });
export const listMentionableMembers = (projectId: string) =>
  request<MentionableMember[]>(`${projectPath(projectId)}/mentionable-members`);
