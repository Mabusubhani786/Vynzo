export interface ITask {
  task_id: string;
  app_name: string;
  project_id: string;
  board_id: string;
  column_id: string;
  team_id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high" | "critical";
  assignee_id?: string;
  reporter_id: string;
  due_date?: Date;
  labels: string[];
  position: number;
  version: number;
  status: "active" | "archived";
  deleted_at?: Date;
}

export interface TaskRecord {
  task_id: string;
  app_name: string;
  project_id: string;
  board_id: string;
  column_id: string;
  team_id: string;
  title: string;
  description?: string;
  priority: "low" | "medium" | "high" | "critical";
  assignee_id?: string;
  reporter_id: string;
  due_date?: Date;
  labels: string[];
  position: number;
  version: number;
  status: "active" | "archived";
  deleted_at?: Date;
}
