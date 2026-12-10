import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Dashboard } from "./api";

function statusRows(buckets: Dashboard["statusBuckets"]) {
  const grouped = new Map<string, { name: string; completed: boolean; count: number }>();
  for (const bucket of buckets) {
    const name = bucket.name.trim() || "Untitled status";
    const key = JSON.stringify([name.toLowerCase(), bucket.completed]);
    const row = grouped.get(key);
    if (row) row.count += bucket.count;
    else grouped.set(key, { name, completed: bucket.completed, count: bucket.count });
  }

  const rows = [...grouped.values()].filter(({ count }) => count > 0);
  const counts = new Map<string, number>();
  for (const { name } of rows) counts.set(name.toLowerCase(), (counts.get(name.toLowerCase()) ?? 0) + 1);
  return rows.map((row) => ({
    ...row,
    label: counts.get(row.name.toLowerCase()) === 1
      ? row.name
      : `${row.name} (${row.completed ? "completed" : "open"})`,
  }));
}

export function BoardStatusChart({ buckets }: { buckets: Dashboard["statusBuckets"] }) {
  const statuses = statusRows(buckets);
  const max = statuses.reduce((highest, { count }) => Math.max(highest, count), 1);

  return (
    <Card size="sm" className="min-w-0 border ring-0">
      <CardHeader><CardTitle><h2 className="text-base font-semibold tracking-tight">Board status</h2></CardTitle></CardHeader>
      <CardContent>
        {statuses.length ? (
          <dl aria-label="Task count by board status" className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
            {statuses.map(({ label, completed, count }) => (
              <div key={JSON.stringify([label, completed])} className="col-span-2 grid grid-cols-subgrid">
                <dt className="flex min-w-0 flex-col gap-1 wrap-anywhere">
                  {label}
                  <Progress aria-hidden="true" value={count} max={max}
                    className={cn("[&_[data-slot=progress-indicator]]:motion-reduce:transition-none",
                      completed && "[&_[data-slot=progress-indicator]]:bg-success")} />
                </dt>
                <dd className="text-right tabular-nums">{count.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <Empty className="min-h-20 p-3"><EmptyHeader><EmptyTitle>No tasks to chart</EmptyTitle>
            <EmptyDescription>Board statuses appear here as tasks are added.</EmptyDescription></EmptyHeader></Empty>
        )}
      </CardContent>
    </Card>
  );
}

export function ProjectProgressChart({ projects }: { projects: Dashboard["projects"] }) {
  return (
    <Card size="sm" className="min-w-0 border ring-0">
      <CardHeader>
        <CardTitle><h2 className="text-base font-semibold tracking-tight">Project progress</h2></CardTitle>
        <CardDescription>Completion counts tasks without visible subtasks.</CardDescription>
      </CardHeader>
      <CardContent>
        {projects.length ? (
          <ul className="divide-y divide-border">
            {projects.map((project) => {
              const percent = project.total ? (project.completed / project.total) * 100 : 0;
              const progressText = `${project.completed.toLocaleString()} of ${project.total.toLocaleString()} complete`;
              return (
                <li key={project.project_id} className="flex min-w-0 flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <Link to="/workspaces/$workspaceId/projects/$projectId"
                      params={{ workspaceId: project.workspace_id, projectId: project.project_id }}
                      className="vynzo-link min-w-0 font-medium wrap-anywhere">{project.name}</Link>
                    <span className="text-xs tabular-nums text-muted-foreground">{progressText}</span>
                  </div>
                  <Progress value={percent} aria-label={`${project.name} completion`} aria-valuetext={progressText}
                    className="[&_[data-slot=progress-indicator]]:motion-reduce:transition-none" />
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty className="min-h-20 p-3"><EmptyHeader><EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>Create a project in a workspace to track completion.</EmptyDescription></EmptyHeader></Empty>
        )}
      </CardContent>
    </Card>
  );
}
