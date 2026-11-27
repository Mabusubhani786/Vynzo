export interface ITaskMember {
  workspace_id: string;
  project_id: string;
  member_id: string;
  member_name: string;
  task_id: string;
  task_title: string;
  relation: "assignee" | "reporter";
}
