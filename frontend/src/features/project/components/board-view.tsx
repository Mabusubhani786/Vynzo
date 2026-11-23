import type { Column, Task, Team } from "../api.ts";

interface Props {
  columns: Column[];
  teams: Team[];
  tasks: Task[];
}

export function BoardView({ columns, teams, tasks }: Props) {
  return (
    <div className="vynzo-board">
      {columns.map((column) => {
        const columnTasks = tasks.filter((task) => task.column_id === column.column_id);
        return (
          <section key={column.column_id} className="vynzo-column">
            <div className="vynzo-column-title">
              <span>{column.name}</span>
              <span className="vynzo-badge">{columnTasks.length}</span>
            </div>
            {columnTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tasks</p>
            ) : (
              columnTasks.map((task) => (
                <article key={task.task_id} className="vynzo-task-card">
                  <p className="font-medium">{task.title}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="vynzo-badge">
                      {teams.find((team) => team.team_id === task.team_id)?.name ?? "Team"}
                    </span>
                    <span className="vynzo-badge vynzo-badge-info">{task.priority}</span>
                  </div>
                </article>
              ))
            )}
          </section>
        );
      })}
    </div>
  );
}
