import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { Column, Task, Team } from "../api.ts";

interface Props {
  columns: Column[];
  teams: Team[];
  tasks: Task[];
}

export function BoardView({ columns, teams, tasks }: Props) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {columns.map((column) => {
        const columnTasks = tasks.filter((task) => task.column_id === column.column_id);
        return (
          <Card key={column.column_id} className="flex min-h-48 flex-col gap-2 bg-muted/40 p-3">
            <div className="flex items-center justify-between text-sm font-semibold">
              <span>{column.name}</span>
              <Badge variant="secondary">{columnTasks.length}</Badge>
            </div>
            {columnTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">No tasks</p>
            ) : (
              columnTasks.map((task) => (
                <Card key={task.task_id} className="p-3 text-sm">
                  <p className="font-medium">{task.title}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="secondary">
                      {teams.find((team) => team.team_id === task.team_id)?.name ?? "Team"}
                    </Badge>
                    <Badge variant="outline">{task.priority}</Badge>
                  </div>
                </Card>
              ))
            )}
          </Card>
        );
      })}
    </div>
  );
}
