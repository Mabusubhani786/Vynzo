import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BoardView } from "@/features/project/components/board-view.tsx";
import { TaskCreateForm } from "@/features/project/components/task-create-form.tsx";
import { createTask, getBoard, listProjectTeams, listTasks, type Column, type Task, type Team } from "@/features/project/api.ts";

export const Route = createFileRoute("/__mainLayout/projects/$projectId/board")({
  component: BoardPage,
});

function BoardPage() {
  const { projectId } = Route.useParams();
  const [columns, setColumns] = useState<Column[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([getBoard(projectId), listProjectTeams(projectId), listTasks(projectId)])
      .then(([board, projectTeams, projectTasks]) => {
        setColumns(board.columns);
        setTeams(projectTeams);
        setTasks(projectTasks);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load board"));
  }, [projectId]);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="vynzo-section-title">Board</h2>
        <p className="vynzo-subtitle">Every task belongs to a team.</p>
      </div>
      <TaskCreateForm
        columns={columns}
        teams={teams}
        onCreate={async (input) => {
          const created = await createTask(projectId, input);
          setTasks((current) => [...current, created]);
        }}
      />
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
      <BoardView columns={columns} teams={teams} tasks={tasks} />
    </div>
  );
}
