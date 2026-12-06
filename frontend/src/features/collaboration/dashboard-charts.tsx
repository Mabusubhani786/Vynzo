import { Bar, BarChart, CartesianGrid, Cell, LabelList, XAxis, YAxis } from "recharts";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import type { Dashboard } from "./api";

const statusConfig = {
  count: { label: "Tasks", color: "var(--primary)" },
  completed: { label: "Completed", color: "var(--success)" },
} satisfies ChartConfig;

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
  const visible = statuses.slice(0, 8);
  const max = Math.max(1, ...visible.map(({ count }) => count));
  const abbreviated = visible.some(({ label }) => label.length > 17);
  const showValues = statuses.length > visible.length || abbreviated;

  return (
    <Card className="min-w-0 border border-border ring-0 sm:[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2 className="vynzo-section-heading">Board status</h2></CardTitle></CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        {visible.length ? (
          <>
            <ChartContainer
              aria-hidden="true"
              config={statusConfig}
              className="aspect-auto w-full"
              style={{ height: Math.max(208, visible.length * 42 + 36) }}
            >
              <BarChart layout="vertical" data={visible} margin={{ top: 2, right: 30, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }} domain={[0, Math.ceil(max * 1.12)]} />
                <YAxis type="category" dataKey="label" width={108} interval={0} tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)" }}
                  tickFormatter={(label: string) => label.length > 17 ? `${label.slice(0, 16)}…` : label} />
                <Bar dataKey="count" fill="var(--color-count)" barSize={21} radius={[0, 4, 4, 0]} isAnimationActive={false}>
                  {visible.map(({ label, completed }) => (
                    <Cell key={label} fill={completed ? "var(--color-completed)" : "var(--color-count)"} />
                  ))}
                  <LabelList dataKey="count" position="right" offset={7} fill="var(--foreground)" />
                </Bar>
              </BarChart>
            </ChartContainer>
            {showValues ? (
              <details className="mt-2 text-sm">
                <summary className="vynzo-link cursor-pointer">View all status counts</summary>
                <StatusCounts statuses={statuses} />
              </details>
            ) : (
              <div className="sr-only"><StatusCounts statuses={statuses} /></div>
            )}
          </>
        ) : (
          <Empty className="min-h-48"><EmptyHeader><EmptyTitle>No tasks to chart</EmptyTitle>
            <EmptyDescription>Board statuses appear here as tasks are added.</EmptyDescription></EmptyHeader></Empty>
        )}
      </CardContent>
    </Card>
  );
}

function StatusCounts({ statuses }: { statuses: ReturnType<typeof statusRows> }) {
  return (
    <dl aria-label="Task count by board status" className="mt-2 divide-y divide-border">
      {statuses.map(({ label, count }) => (
        <div key={label} className="flex justify-between gap-3 py-2">
          <dt className="min-w-0 break-words">{label}</dt><dd className="tabular-nums">{count}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProjectProgressChart({ projects }: { projects: Dashboard["projects"] }) {
  return (
    <Card className="min-w-0 border border-border ring-0 sm:[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2 className="vynzo-section-heading">Project progress</h2></CardTitle></CardHeader>
      <CardContent>
        {projects.length ? (
          <ul className="divide-y divide-border">
            {projects.map((project) => {
              const percent = project.total ? (project.completed / project.total) * 100 : 0;
              return (
                <li key={project.project_id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 first:pt-0 min-[540px]:grid-cols-[minmax(0,1fr)_minmax(3rem,1fr)_auto] min-[1280px]:gap-x-4">
                  <Link to="/workspaces/$workspaceId/projects/$projectId"
                    params={{ workspaceId: project.workspace_id, projectId: project.project_id }}
                    className="vynzo-link min-w-0 break-words py-1 font-medium">{project.name}</Link>
                  <Progress value={percent} aria-label={`${project.name} completion`}
                    aria-valuetext={`${project.completed} of ${project.total} tasks complete`}
                    className="col-span-2 row-start-2 min-w-0 [&_[data-slot=progress-track]]:h-2.5 [&_[data-slot=progress-indicator]]:motion-reduce:transition-none min-[540px]:col-span-1 min-[540px]:col-start-2 min-[540px]:row-start-1" />
                  <span className="col-start-2 row-start-1 shrink-0 tabular-nums text-muted-foreground min-[540px]:col-start-3">
                    {project.completed} of {project.total}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty className="min-h-48"><EmptyHeader><EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>Create a project in a workspace to track completion.</EmptyDescription></EmptyHeader></Empty>
        )}
      </CardContent>
    </Card>
  );
}
