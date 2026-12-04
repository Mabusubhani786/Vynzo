import { Link, createFileRoute } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { dashboard, type Dashboard } from "@/features/collaboration/api";

export const Route = createFileRoute("/__mainLayout/home")({
  loader: dashboard,
  pendingComponent: () => <p role="status">Loading work overview…</p>,
  component: WorkOverview,
});

function WorkOverview() {
  const data = Route.useLoaderData();
  const statusCounts = new Map<string, number>();
  for (const bucket of data.statusBuckets) {
    statusCounts.set(bucket.name, (statusCounts.get(bucket.name) ?? 0) + bucket.count);
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Workspaces", data.workspaces.length],
          ["Projects", data.projects.length],
          ["Active work items", data.taskCount],
          ["Completed work items", data.completedCount],
          ["Overdue work items", data.overdueCount],
        ].map(([label, count]) => <Card key={label} className="gap-2">
          <CardHeader><CardTitle className="text-sm">{label}</CardTitle></CardHeader>
          <CardContent className="text-2xl tabular-nums">{count}</CardContent>
        </Card>)}
      </div>
      <Card className="gap-3">
        <CardHeader><CardTitle>Board status</CardTitle></CardHeader>
        <CardContent>
          {statusCounts.size === 0 ? (
            <p className="text-sm text-muted-foreground">No work items yet.</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {[...statusCounts].map(([name, count]) => (
                <li key={name} className="rounded-md border px-3 py-1 text-sm">
                  {name} <span className="tabular-nums text-muted-foreground">{count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="pt-2 text-xs text-muted-foreground">Overdue counts work due before {data.dueDateCutoff} that is not in a completed column.</p>
        </CardContent>
      </Card>
      {data.projects.length === 0 && <p className="text-sm">Create a project in one of your <Link className="underline" to="/workspaces">workspaces</Link> to start tracking work.</p>}
      <div className="grid gap-3 lg:grid-cols-3">
        <Summary title="Assigned to me" tasks={data.myTasks} projects={data.projects} />
        <Summary title="Overdue" tasks={data.overdueTasks} projects={data.projects} />
        <Summary title="Recently updated" tasks={data.recentTasks} projects={data.projects} />
      </div>
      {data.projects.length > 0 && <Card className="gap-3">
        <CardHeader><CardTitle>Project progress</CardTitle></CardHeader>
        <CardContent className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">Tasks with subtasks are counted through their subtasks.</p>
          {data.projects.map((project) => <div key={project.project_id} className="flex flex-wrap items-center justify-between gap-2">
            <Link to="/workspaces/$workspaceId/projects/$projectId" params={{ workspaceId: project.workspace_id, projectId: project.project_id }} className="text-sm font-medium hover:underline">{project.name}</Link>
            <p className="text-sm tabular-nums text-muted-foreground">{project.completed} of {project.total} complete</p>
          </div>)}
        </CardContent>
      </Card>}
      {data.activity.length > 0 && <Card className="gap-3">
        <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-2">
            {data.activity.map((item) => <li key={item.event_id} className="flex justify-between gap-2 text-sm capitalize">
              {item.type.replaceAll(".", " ")}
              <time className="text-muted-foreground" dateTime={item.occurred_at}>{new Date(item.occurred_at).toLocaleString()}</time>
            </li>)}
          </ul>
        </CardContent>
      </Card>}
    </div>
  );
}

function Summary({ title, tasks, projects }: { title: string; tasks: Dashboard["myTasks"]; projects: Dashboard["projects"] }) {
  const projectById = new Map(projects.map((project) => [project.project_id, project]));
  return <Card className="gap-3">
    <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
    <CardContent>
      {tasks.length === 0 ? <p className="text-sm text-muted-foreground">No tasks here yet.</p> : <ul className="flex flex-col gap-2">
        {tasks.map((task) => {
          const project = projectById.get(task.project_id);
          return project && <li key={task.task_id}>
            <Link to="/workspaces/$workspaceId/projects/$projectId" params={{ workspaceId: project.workspace_id, projectId: project.project_id }} search={{ task: task.task_id }} className="block rounded-md p-2 hover:bg-muted">
              <p className="break-words text-sm font-medium">{task.title}</p>
              <p className="text-xs text-muted-foreground">{project.name}</p>
            </Link>
          </li>;
        })}
      </ul>}
    </CardContent>
  </Card>;
}
