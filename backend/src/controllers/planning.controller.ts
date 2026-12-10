import domainController from "@/controllers/domain.controller.ts";
import projectController from "@/controllers/project.controller.ts";
import { nonDeletedTask } from "@/infrastructure/db/prisma-filters.ts";
import { getPrisma, isPrismaError } from "@/infrastructure/db/prisma.ts";
import type { Actor } from "@/schemas/types/member.types.ts";
import type { TaskRecord } from "@/schemas/types/task.types.ts";
import { AppError } from "@/shared/errors/index.ts";
import { prismaProjectTransaction } from "@/shared/realtime/project-events.ts";
import { prismaProjectAccess } from "./project-permissions.ts";
import { planSchema, type PlanningChange, type ProjectPlan } from "./planning.contract.ts";
import { addDependency, assignPlannedTask } from "./planning.rules.ts";

const emptyPlan = (): ProjectPlan => ({
  revision: 0, sprints: [], milestones: [], assignments: [], estimates: [], dependencies: [], capacity: [],
});

const missing = (name: string) => new AppError(404, "not_found", `${name} not found`);
const stale = () => new AppError(409, "conflict", "Project planning changed elsewhere. Refresh and try again");

function filterPlanning(plan: ProjectPlan, tasks: Pick<TaskRecord, "task_id" | "position">[], teamIds: string[]) {
  const known = new Set(tasks.map((task) => task.task_id));
  const included = new Set<string>();
  const assignments = plan.assignments.filter((assignment) => {
    if (!known.has(assignment.task_id) || included.has(assignment.task_id)) return false;
    included.add(assignment.task_id);
    return true;
  });
  let rank = assignments.reduce(
    (current, entry) => entry.sprint_id === null ? Math.max(current, entry.position + 1) : current, 0,
  );
  const backlog = tasks.filter((task) => !included.has(task.task_id))
    .sort((left, right) => left.position - right.position || left.task_id.localeCompare(right.task_id));
  for (const task of backlog) assignments.push({ task_id: task.task_id, sprint_id: null, position: rank++ });
  return {
    ...plan,
    assignments,
    estimates: plan.estimates.filter((estimate) => known.has(estimate.task_id)),
    dependencies: plan.dependencies.filter((edge) => known.has(edge.task_id) && known.has(edge.depends_on)),
    capacity: plan.capacity.filter((entry) => teamIds.includes(entry.team_id)),
  };
}

function replaceKey<T, K extends keyof T>(items: T[], key: K, next: T) {
  return [...items.filter((item) => item[key] !== next[key]), next];
}

function applyChange(plan: ProjectPlan, change: PlanningChange, teamIds: string[], taskIds: ReadonlySet<string>) {
  function validateTask(id: string) {
    if (!taskIds.has(id)) throw missing("Task");
  }

  switch (change.action) {
    case "save_sprint":
      plan.sprints = replaceKey(plan.sprints, "sprint_id", change.sprint);
      break;
    case "delete_sprint": {
      if (!plan.sprints.some((sprint) => sprint.sprint_id === change.sprint_id)) throw missing("Sprint");
      plan.sprints = plan.sprints.filter((sprint) => sprint.sprint_id !== change.sprint_id);
      const outgoing = plan.assignments.filter((entry) => entry.sprint_id === change.sprint_id)
        .sort((left, right) => left.position - right.position);
      const backlog = plan.assignments.filter((entry) => entry.sprint_id === null)
        .sort((left, right) => left.position - right.position);
      plan.assignments = [
        ...plan.assignments.filter((entry) => entry.sprint_id !== change.sprint_id && entry.sprint_id !== null),
        ...[...backlog, ...outgoing].map(({ task_id }, position) => ({ task_id, sprint_id: null, position })),
      ];
      break;
    }
    case "save_milestone":
      plan.milestones = replaceKey(plan.milestones, "milestone_id", change.milestone);
      break;
    case "delete_milestone":
      if (!plan.milestones.some((milestone) => milestone.milestone_id === change.milestone_id)) throw missing("Milestone");
      plan.milestones = plan.milestones.filter((milestone) => milestone.milestone_id !== change.milestone_id);
      break;
    case "assign_task":
      validateTask(change.assignment.task_id);
      if (change.assignment.sprint_id && !plan.sprints.some((sprint) => sprint.sprint_id === change.assignment.sprint_id)) {
        throw missing("Sprint");
      }
      plan.assignments = assignPlannedTask(plan.assignments, change.assignment);
      break;
    case "add_dependency":
      validateTask(change.dependency.task_id);
      validateTask(change.dependency.depends_on);
      plan.dependencies = addDependency(plan.dependencies, change.dependency);
      break;
    case "remove_dependency":
      validateTask(change.dependency.task_id);
      validateTask(change.dependency.depends_on);
      plan.dependencies = plan.dependencies.filter((edge) => edge.task_id !== change.dependency.task_id ||
        edge.depends_on !== change.dependency.depends_on);
      break;
    case "estimate_task":
      validateTask(change.estimate.task_id);
      plan.estimates = replaceKey(plan.estimates, "task_id", change.estimate);
      break;
    case "set_capacity":
      if (!teamIds.includes(change.capacity.team_id)) throw missing("Team");
      plan.capacity = replaceKey(plan.capacity, "team_id", change.capacity);
      break;
  }
}

export async function getProjectPlanning(actor: Actor, projectId: string) {
  await domainController.getProject(actor, projectId);
  const [project, stored, tasks, teams] = await Promise.all([
    projectController.findProject(projectId),
    getPrisma().projectPlanning.findUnique({ where: { project_id: projectId } }),
    domainController.listTasks(actor, projectId),
    domainController.projectTeams(actor, projectId),
  ]);
  if (!project) throw missing("Project");
  const plan = filterPlanning(stored ? planSchema.parse(stored) : emptyPlan(), tasks, teams.map(({ team_id }) => team_id));
  const columns = [
    ...(project.primary_columns ?? []),
    ...(project.additional_boards ?? []).filter((board) => !board.archived).flatMap((board) => board.columns),
  ].map(({ column_id, name, is_done }) => ({ column_id, name, is_done }));
  return {
    plan, columns,
    tasks: tasks.map(({ task_id, board_id, parent_task_id, title, team_id, assignee_id, column_id, priority, start_date, due_date }) =>
      ({ task_id, board_id, parent_task_id, title, team_id, assignee_id, column_id, priority,
        start_date: start_date?.toISOString() ?? null, due_date: due_date?.toISOString() ?? null })),
  };
}

export async function getProjectWorkload(actor: Actor, projectId: string, sprintId?: string) {
  const { plan, columns, tasks } = await getProjectPlanning(actor, projectId);
  if (sprintId && !plan.sprints.some((sprint) => sprint.sprint_id === sprintId)) throw missing("Sprint");

  const teams = await domainController.projectTeams(actor, projectId);
  const parentIds = new Set(tasks.flatMap(({ parent_task_id }) => parent_task_id ? [parent_task_id] : []));
  const sprintTasks = new Set(plan.assignments.filter(({ sprint_id }) => sprint_id === sprintId)
    .map(({ task_id }) => task_id));
  const completedColumns = new Set(columns.filter(({ is_done }) => is_done).map(({ column_id }) => column_id));
  const estimates = new Map(plan.estimates.map(({ task_id, hours }) => [task_id, hours]));
  const capacities = new Map(plan.capacity.map(({ team_id, hours }) => [team_id, hours]));
  const rows = teams.map(({ team_id, name }) => ({
    team_id, name, total: 0, completed: 0, open_hours: 0, unestimated: 0,
    capacity_hours: capacities.get(team_id) ?? null,
  }));
  const rowsByTeam = new Map(rows.map((row) => [row.team_id, row]));

  for (const task of tasks) {
    if (parentIds.has(task.task_id) || (sprintId && !sprintTasks.has(task.task_id))) continue;
    const row = rowsByTeam.get(task.team_id);
    if (!row) continue;

    row.total += 1;
    if (completedColumns.has(task.column_id)) {
      row.completed += 1;
    } else {
      const hours = estimates.get(task.task_id);
      if (hours === undefined) row.unestimated += 1;
      else row.open_hours += hours;
    }
  }

  return { revision: plan.revision, sprint_id: sprintId ?? null, rows };
}

export function formatProjectWorkloadCsv({ rows }: Awaited<ReturnType<typeof getProjectWorkload>>) {
  const header = "Team,Leaf tasks,Completed,Open estimated hours,Unestimated,Capacity hours";
  const lines = rows.map(({ name, total, completed, open_hours, unestimated, capacity_hours }) => {
    const prefix = /^[\s=+@-]/.test(name) ? "'" : "";
    const team = `"${prefix}${name.replaceAll('"', '""')}"`;
    return [team, total, completed, open_hours, unestimated, capacity_hours ?? ""].join(",");
  });
  return [header, ...lines].join("\r\n");
}

export async function updateProjectPlanning(actor: Actor, projectId: string, expected: number, change: PlanningChange) {
  return prismaProjectTransaction(async (tx, record) => {
    const { project, can_manage } = await prismaProjectAccess(tx, projectId, actor.member_id);
    if (!can_manage) throw new AppError(403, "forbidden", "Insufficient permissions");
    const tasks = await tx.task.findMany({
      where: { project_id: projectId, status: "active", ...nonDeletedTask }, select: { task_id: true, position: true, team_id: true },
    });
    const stored = await tx.projectPlanning.findUnique({ where: { project_id: projectId } });
    const plan = filterPlanning(stored ? planSchema.parse(stored) : emptyPlan(), tasks, project.team_ids);
    if (plan.revision !== expected) throw stale();
    const visibleTeamIds = await tx.team.findMany({
      where: { app_name: "vynzo", workspace_id: project.workspace_id, status: "active", team_id: { in: project.team_ids },
        OR: [{ project_id: projectId }, { project_id: null }, { project_id: { isSet: false } }],
        member_ids: { some: { member_id: actor.member_id } } },
      select: { team_id: true },
    });
    const visibleTeams = new Set(visibleTeamIds.map(({ team_id }) => team_id));
    const visibleTasks = tasks.filter(({ team_id }) => visibleTeams.has(team_id));
    applyChange(plan, change, project.team_ids, new Set(visibleTasks.map(({ task_id }) => task_id)));
    // shortcut: keep planning in one bounded document, split storage for projects over this limit.
    if (plan.assignments.length > 5000 || plan.dependencies.length > 5000 ||
        plan.sprints.length > 200 || plan.milestones.length > 200) {
      throw new AppError(422, "validation_error", "This project has reached its planning limit");
    }
    plan.revision += 1;
    if (stored) {
      const { count } = await tx.projectPlanning.updateMany({
        where: { project_id: projectId, revision: expected }, data: plan,
      });
      if (!count) throw stale();
    } else {
      try {
        await tx.projectPlanning.create({ data: { project_id: projectId, ...plan } });
      } catch (cause) {
        if (isPrismaError(cause, "P2002")) throw stale();
        throw cause;
      }
    }
    const resourceId = change.action === "save_sprint" ? change.sprint.sprint_id
      : change.action === "delete_sprint" ? change.sprint_id
      : change.action === "save_milestone" ? change.milestone.milestone_id
      : change.action === "delete_milestone" ? change.milestone_id
      : projectId;
    record(project.workspace_id, {
      projectId, type: `planning.${change.action}`, resourceId, actorId: actor.member_id,
      version: plan.revision,
    });
    return filterPlanning(plan, visibleTasks, project.team_ids);
  });
}
