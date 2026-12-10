import { useState } from "react";
import { Link, createFileRoute, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Check, ChevronRight, Folder, Pencil, Plus, RefreshCw } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { RecordSearch } from "@/components/record-search";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dashboard, type Dashboard } from "@/features/collaboration/api";
import { BoardStatusChart, ProjectProgressChart } from "@/features/collaboration/dashboard-charts";
import { cn, matchesSearch } from "@/lib/utils";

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
      <PageHeading title="Work overview" visuallyHidden />
      <Skeleton className="h-8 w-36" />
      <Skeleton className="h-20 w-full" />
      <div className="vynzo-dashboard-grid">
        <Skeleton className="h-64" />
        <Skeleton className="h-44" />
      </div>
    </div>
  );
}

function DashboardError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <div className="vynzo-dashboard items-start">
      <PageHeading title="Work overview" />
      <Alert variant="destructive" role="alert">
        <AlertTitle>Could not load the dashboard</AlertTitle>
        <AlertDescription>Try loading the work overview again.</AlertDescription>
      </Alert>
      <Button size="sm" variant="outline" onClick={() => void router.invalidate().then(reset)}>Try again</Button>
    </div>
  );
}

function WorkOverview() {
  const data = Route.useLoaderData();

  return (
    <div className="vynzo-dashboard">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Work overview</h1>
        <Button variant="outline" nativeButton={false} render={<Link to="/workspaces" />}>
          <Folder data-icon="inline-start" aria-hidden="true" /> Workspaces
        </Button>
      </header>
      <MetricSummary data={data} />
      <div className="vynzo-dashboard-grid">
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <TaskQueue data={data} />
          <ActivityPanel activity={data.activity} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <ProjectProgressChart projects={data.projects} />
          <BoardStatusChart buckets={data.statusBuckets} />
        </div>
      </div>
    </div>
  );
}

function MetricSummary({ data }: { data: Dashboard }) {
  const metrics = [
    { label: "Total tasks", value: data.taskCount },
    { label: "Completed", value: data.completedCount },
    { label: "Overdue", value: data.overdueCount, urgent: data.overdueCount > 0 },
    { label: "Projects", value: data.projects.length },
  ];

  return (
    <dl aria-label="Work summary" className="vynzo-dashboard-metrics">
      {metrics.map(({ label, value, urgent }) => (
        <div key={label} className="vynzo-dashboard-metric">
          <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
          <dd className={cn("mt-1 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl", urgent && "text-destructive")}>
            {value.toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function TaskQueue({ data }: { data: Dashboard }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeQueue, setActiveQueue] = useState("assigned");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const projects = new Map(data.projects.map((project) => [project.project_id, project]));
  const queues = [
    { key: "assigned", label: "Assigned", tasks: data.myTasks, empty: "You have no assigned tasks." },
    { key: "overdue", label: "Overdue", tasks: data.overdueTasks, empty: "There are no overdue tasks." },
    { key: "recent", label: "Recent", tasks: data.recentTasks, empty: "There are no recent task updates." },
  ].map(({ tasks, ...queue }) => ({
    ...queue,
    hasTasks: tasks.some((task) => projects.has(task.project_id)),
    visible: tasks.flatMap((task) => {
      const project = projects.get(task.project_id);
      return project && matchesSearch(query, task.title, project.name) ? [{ task, project }] : [];
    }),
  }));
  const active = queues.find(({ key }) => key === activeQueue);
  const matchCount = active?.visible.length ?? 0;

  async function refresh() {
    setRefreshing(true);
    setRefreshError(false);
    try {
      await router.invalidate({ sync: true });
    } catch {
      setRefreshError(true);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <Card size="sm" className="min-w-0 border ring-0">
      <CardHeader className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle><h2 className="text-base font-semibold tracking-tight">Task queue</h2></CardTitle>
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <RecordSearch label="Filter by task or project" placeholder="Task or project…" value={query}
            onChange={setQuery} className="flex-1 pointer-coarse:h-11 sm:w-56" />
          <Button type="button" variant="outline" size="icon" className="pointer-coarse:size-11"
            aria-label="Refresh dashboard" title="Refresh dashboard"
            disabled={refreshing} aria-busy={refreshing} onClick={() => void refresh()}>
            {refreshing ? <Spinner aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {refreshError && (
          <Alert variant="destructive" role="alert" className="mb-2">
            <AlertDescription>Unable to refresh. Try again.</AlertDescription>
          </Alert>
        )}
        <p role="status" className="sr-only">
          {query.trim() && active ? `${matchCount} matching ${matchCount === 1 ? "task" : "tasks"} in ${active.label}` : ""}
        </p>
        <Tabs value={activeQueue} onValueChange={setActiveQueue}>
          <TabsList aria-label="Task queue" variant="line" className="w-full justify-start border-b p-0 pointer-coarse:h-11">
            {queues.map(({ key, label }) => (
              <TabsTrigger key={key} value={key} className="after:bottom-0 sm:flex-none sm:px-3">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          {queues.map(({ key, visible, empty, hasTasks }) => (
            <TabsContent key={key} value={key} className="min-w-0 focus-visible:outline focus-visible:outline-ring">
              {key === "overdue" && (
                <p className="py-1.5 text-xs text-muted-foreground">
                  Incomplete tasks due before {dateOnly.format(new Date(`${data.dueDateCutoff}T00:00:00Z`))}.
                </p>
              )}
              {visible.length ? (
                <ul className="divide-y divide-border">
                  {visible.map(({ task, project }) => (
                    <li key={task.task_id}>
                      <Link to="/workspaces/$workspaceId/projects/$projectId"
                        params={{ workspaceId: project.workspace_id, projectId: project.project_id }}
                        search={{ task: task.task_id }} className="group vynzo-dashboard-task-row">
                        <span className="min-w-0">
                          <span className="block font-medium wrap-anywhere group-hover:underline">{task.title}</span>
                          <span className="block text-xs wrap-anywhere text-muted-foreground">{project.name}</span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty className="min-h-20 p-3">
                  <EmptyHeader><EmptyDescription>{hasTasks && query.trim() ? "No tasks match your filter." : empty}</EmptyDescription></EmptyHeader>
                </Empty>
              )}
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}

function ActivityPanel({ activity }: { activity: Dashboard["activity"] }) {
  return (
    <Card size="sm" className="min-w-0 border ring-0">
      <CardHeader><CardTitle><h2 className="text-base font-semibold tracking-tight">Recent activity</h2></CardTitle></CardHeader>
      <CardContent>
        {activity.length ? (
          <ul className="divide-y divide-border">
            {activity.map((item) => {
              const Icon = item.type.endsWith(".created") ? Plus : item.type.endsWith(".completed") ? Check : Pencil;
              return (
                <li key={item.event_id} className="flex items-start gap-2.5 py-2 first:pt-0 last:pb-0">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:justify-between sm:gap-3">
                    <div className="min-w-0">
                      <p className="font-medium wrap-anywhere first-letter:uppercase">{item.type.replace(/[._]/g, " ")}</p>
                      {item.resource?.available && <p className="text-xs wrap-anywhere text-muted-foreground">{item.resource.label}</p>}
                    </div>
                    <time className="shrink-0 text-xs text-muted-foreground sm:max-w-28 sm:text-right" dateTime={item.occurred_at}>
                      {dateTime.format(new Date(item.occurred_at))}
                    </time>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <Empty className="min-h-20 p-3"><EmptyHeader><EmptyDescription>No recent activity.</EmptyDescription></EmptyHeader></Empty>}
      </CardContent>
    </Card>
  );
}
