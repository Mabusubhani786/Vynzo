import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { Check, ChevronRight, Folder, Pencil, Plus } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dashboard, type Dashboard } from "@/features/collaboration/api";
import { BoardStatusChart, ProjectProgressChart } from "@/features/collaboration/dashboard-charts";

export const Route = createFileRoute("/__mainLayout/home")({
  loader: dashboard,
  pendingComponent: DashboardLoading,
  errorComponent: DashboardError,
  component: WorkOverview,
});

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

function DashboardLoading() {
  return (
    <div className="vynzo-dashboard" role="status" aria-label="Loading work overview">
      <PageHeading title="Work overview" />
      <Skeleton className="h-27 w-full" />
      <div className="vynzo-dashboard-grid"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
    </div>
  );
}

function DashboardError() {
  const router = useRouter();
  return (
    <div className="vynzo-dashboard">
      <PageHeading title="Work overview" />
      <Alert variant="destructive">
        <AlertTitle>Could not load the dashboard</AlertTitle>
        <AlertDescription>Try loading the work overview again.</AlertDescription>
      </Alert>
      <Button className="self-start" variant="outline" onClick={() => void router.invalidate()}>Try again</Button>
    </div>
  );
}

function WorkOverview() {
  const data = Route.useLoaderData();
  const workspaceCount = data.workspaces.length;
  const projectCount = data.projects.length;
  const scope = `${workspaceCount} ${workspaceCount === 1 ? "workspace" : "workspaces"} and ${projectCount} ${projectCount === 1 ? "project" : "projects"}`;

  return (
    <div className="vynzo-dashboard">
      <PageHeading title="Work overview" description={scope}
        action={<Button variant="outline" size="lg" render={<Link to="/workspaces" />}>
          <Folder data-icon="inline-start" aria-hidden="true" /> Workspaces
        </Button>} />
      <MetricSummary data={data} />
      <div className="vynzo-dashboard-grid">
        <BoardStatusChart buckets={data.statusBuckets} />
        <ProjectProgressChart projects={data.projects} />
      </div>
      <div className="vynzo-dashboard-grid">
        <TaskQueue data={data} />
        <ActivityPanel data={data} />
      </div>
    </div>
  );
}

function MetricSummary({ data }: { data: Dashboard }) {
  return (
    <dl aria-label="Work summary" className="vynzo-dashboard-metrics">
      {[
        { label: "Total tasks", value: data.taskCount },
        { label: "Completed", value: data.completedCount },
        { label: "Overdue", value: data.overdueCount },
        { label: "Projects", value: data.projects.length },
      ].map(({ label, value }) => (
        <div key={label} className="vynzo-dashboard-metric">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function TaskQueue({ data }: { data: Dashboard }) {
  const projects = new Map(data.projects.map((project) => [project.project_id, project]));
  const queues = [
    { key: "assigned", label: "Assigned to me", tasks: data.myTasks, empty: "You have no assigned tasks." },
    { key: "overdue", label: "Overdue", tasks: data.overdueTasks, empty: "There are no overdue tasks." },
    { key: "recent", label: "Recently updated", tasks: data.recentTasks, empty: "There are no recent task updates." },
  ];

  return (
    <Card className="min-w-0 border border-border ring-0 sm:[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2 className="vynzo-section-heading">Task queue</h2></CardTitle></CardHeader>
      <CardContent>
        <Tabs defaultValue="assigned" className="gap-3">
          <TabsList aria-label="Task queue" variant="line" className="grid h-auto min-h-10 w-full grid-cols-3 border-b border-border sm:flex sm:justify-start">
            {queues.map(({ key, label }) => (
              <TabsTrigger key={key} value={key} className="h-full min-h-10 whitespace-normal px-1 text-xs leading-tight sm:flex-none sm:px-3 sm:text-sm">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {queues.map(({ key, tasks, empty }) => (
            <TabsContent key={key} value={key} className="min-w-0 focus-visible:outline focus-visible:outline-ring">
              {key === "overdue" && <p className="mb-2 text-xs text-muted-foreground">
                Incomplete tasks due before {dateOnly.format(new Date(`${data.dueDateCutoff}T00:00:00Z`))}.
              </p>}
              {tasks.length ? (
                <ul className="divide-y divide-border">
                  {tasks.map((task) => {
                    const project = projects.get(task.project_id);
                    if (!project) return null;
                    return (
                      <li key={task.task_id}>
                        <Link to="/workspaces/$workspaceId/projects/$projectId"
                          params={{ workspaceId: project.workspace_id, projectId: project.project_id }}
                          search={{ task: task.task_id }} className="vynzo-dashboard-task-row">
                          <span className="vynzo-link min-w-0 break-words font-medium">{task.title}</span>
                          <span className="min-w-0 break-words text-xs text-muted-foreground">{project.name}</span>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : <Empty className="min-h-28"><EmptyHeader><EmptyDescription>{empty}</EmptyDescription></EmptyHeader></Empty>}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}

function ActivityPanel({ data }: { data: Dashboard }) {
  return (
    <Card className="min-w-0 border border-border ring-0 sm:[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2 className="vynzo-section-heading">Recent activity</h2></CardTitle></CardHeader>
      <CardContent>
        {data.activity.length ? (
          <ul className="divide-y divide-border">
            {data.activity.map((item) => {
              const Icon = item.type.endsWith(".created") ? Plus : item.type.endsWith(".completed") ? Check : Pencil;
              return (
                <li key={item.event_id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium first-letter:uppercase">{item.type.replace(/[._]/g, " ")}</p>
                    {item.resource?.available && <p className="break-words text-xs text-muted-foreground">{item.resource.label}</p>}
                  </div>
                  <time className="max-w-32 text-right text-xs leading-relaxed text-muted-foreground" dateTime={item.occurred_at}>
                    {dateTime.format(new Date(item.occurred_at))}
                  </time>
                </li>
              );
            })}
          </ul>
        ) : <Empty className="min-h-36"><EmptyHeader><EmptyDescription>No recent activity.</EmptyDescription></EmptyHeader></Empty>}
      </CardContent>
    </Card>
  );
}
