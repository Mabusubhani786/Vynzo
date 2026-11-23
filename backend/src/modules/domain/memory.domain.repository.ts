import type {
  BoardRecord,
  ColumnRecord,
  DomainRepository,
  ProjectRecord,
  TaskRecord,
  TeamRecord,
} from "./types.ts";

export const createMemoryDomainRepository = () => {
  const projects: ProjectRecord[] = [];
  const teams: TeamRecord[] = [];
  const boards: BoardRecord[] = [];
  const columns: ColumnRecord[] = [];
  const tasks: TaskRecord[] = [];

  const repository: DomainRepository = {
    createProject: async (input) => {
      const record: ProjectRecord = {
        ...input,
        status: "active",
        team_ids: [],
      };
      projects.push(record);
      return record;
    },
    findProject: async (project_id) => projects.find((p) => p.project_id === project_id) ?? null,
    listProjects: async (workspace_id) =>
      projects.filter((p) => p.workspace_id === workspace_id && p.status === "active"),
    updateProject: async (project_id, patch) => {
      const project = projects.find((p) => p.project_id === project_id);
      if (!project) return null;
      Object.assign(project, patch);
      return project;
    },
    createTeam: async (input) => {
      const record: TeamRecord = { ...input, status: "active", member_ids: [] };
      teams.push(record);
      return record;
    },
    findTeam: async (team_id) => teams.find((t) => t.team_id === team_id) ?? null,
    listTeams: async (workspace_id) =>
      teams.filter((t) => t.workspace_id === workspace_id && t.status === "active"),
    updateTeam: async (team_id, patch) => {
      const team = teams.find((t) => t.team_id === team_id);
      if (!team) return null;
      Object.assign(team, patch);
      return team;
    },
    addTeamMember: async (team_id, user_id, role) => {
      const team = teams.find((t) => t.team_id === team_id);
      if (!team) return;
      const member = team.member_ids.find((m) => m.user_id === user_id);
      if (member) member.role = role;
      else team.member_ids.push({ user_id, role });
    },
    removeTeamMember: async (team_id, user_id) => {
      const team = teams.find((t) => t.team_id === team_id);
      if (team) team.member_ids = team.member_ids.filter((m) => m.user_id !== user_id);
    },
    listTeamMembers: async (team_id) => teams.find((t) => t.team_id === team_id)?.member_ids ?? [],
    addProjectTeam: async (project_id, team_id) => {
      const project = projects.find((p) => p.project_id === project_id);
      if (project && !project.team_ids.includes(team_id)) project.team_ids.push(team_id);
    },
    removeProjectTeam: async (project_id, team_id) => {
      const project = projects.find((p) => p.project_id === project_id);
      if (project) project.team_ids = project.team_ids.filter((id) => id !== team_id);
    },
    createBoard: async (input) => {
      const record: BoardRecord = { ...input, type: input.type ?? "primary" };
      boards.push(record);
      return record;
    },
    findBoard: async (board_id) => boards.find((b) => b.board_id === board_id) ?? null,
    listColumns: async (board_id) =>
      columns.filter((c) => c.board_id === board_id).sort((a, b) => a.position - b.position),
    findColumn: async (column_id) => columns.find((c) => c.column_id === column_id) ?? null,
    createColumn: async (input) => {
      const record: ColumnRecord = { ...input };
      columns.push(record);
      return record;
    },
    updateColumn: async (column_id, patch) => {
      const column = columns.find((c) => c.column_id === column_id);
      if (!column) return null;
      Object.assign(column, patch);
      return column;
    },
    deleteColumn: async (column_id) => {
      const index = columns.findIndex((c) => c.column_id === column_id);
      if (index >= 0) columns.splice(index, 1);
    },
    countTasksInColumn: async (column_id) =>
      tasks.filter((t) => t.column_id === column_id && !t.deleted_at).length,
    createTask: async (input) => {
      const record: TaskRecord = {
        ...input,
        labels: input.labels ?? [],
        position: input.position ?? 0,
        version: 1,
        status: "active",
      };
      tasks.push(record);
      return record;
    },
    findTask: async (task_id) => tasks.find((t) => t.task_id === task_id) ?? null,
    listTasks: async (project_id) =>
      tasks.filter((t) => t.project_id === project_id && !t.deleted_at),
    updateTask: async (task_id, patch) => {
      const task = tasks.find((t) => t.task_id === task_id);
      if (!task) return null;
      Object.assign(task, patch);
      return task;
    },
    deleteTask: async (task_id) => {
      const task = tasks.find((t) => t.task_id === task_id);
      if (task) task.deleted_at = new Date();
    },
  };

  return { repository, projects, teams, boards, columns, tasks };
};
