import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { RecordDialog } from "@/components/record-dialog";
import { PageToolbar } from "@/components/page-toolbar";
import { NoData } from "@/components/no-data";
import {
  type ReactNode,
  useEffect,
  useId,
  useState,
  type FormEvent,
} from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormCombobox } from "@/components/form-combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api";
import {
  deleteSavedView,
  listMentionableMembers,
  listSavedViews,
  saveView,
  type MentionableMember,
  type ProductivityColumn,
  type ProductivityTask,
  type ProductivityTeam,
  type SavedView,
  type WorkFilters,
} from "./api.ts";
import { ProjectPlanningPanel } from "./planning-panel.tsx";
import {
  getPlanning,
  type PlanningSnapshot,
  type PlanningTask,
} from "./planning-api.ts";

export { TaskDetailsProductivity } from "./task-details-productivity.tsx";

interface Props {
  projectId: string;
  tasks: readonly ProductivityTask[];
  teams: readonly ProductivityTeam[];
  columns: readonly ProductivityColumn[];
  onChange: () => Promise<unknown> | unknown;
  onOpenTask?: (taskId: string, boardId?: string) => void;
  canManage?: boolean;
  revision?: number;
  actions?: ReactNode;
  onRefresh: () => Promise<unknown>;
}

const priorities = ["low", "medium", "high", "critical"] as const;
const monthFormat = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "long",
  timeZone: "UTC",
});
const dayFormat = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const dateKey = (date: Date) => date.toISOString().slice(0, 10);

function matches(
  task: PlanningTask,
  filters: WorkFilters,
  today: string,
  isDone: boolean
) {
  if (filters.q && !task.title.toLowerCase().includes(filters.q.toLowerCase()))
    return false;
  if (filters.team_id && filters.team_id !== task.team_id) return false;
  if (filters.column_id && filters.column_id !== task.column_id) return false;
  if (filters.priority && filters.priority !== task.priority) return false;
  if (filters.assignee_id === "unassigned" && task.assignee_id) return false;
  if (
    filters.assignee_id &&
    filters.assignee_id !== "unassigned" &&
    filters.assignee_id !== task.assignee_id
  )
    return false;
  if (filters.due === "overdue")
    return Boolean(
      task.due_date && task.due_date.slice(0, 10) < today && !isDone
    );
  if (filters.due === "scheduled") return Boolean(task.due_date);
  if (filters.due === "unscheduled") return !task.due_date;
  return true;
}

export function ProductivityPanel(props: Props) {
  return <ProjectProductivity key={props.projectId} {...props} />;
}

function ProjectProductivity({
  projectId,
  tasks,
  teams,
  columns,
  onOpenTask,
  canManage = false,
  revision = 0,
  actions,
  onRefresh,
}: Props) {
  const id = useId();
  const [filters, setFilters] = useState<WorkFilters>({});
  const [views, setViews] = useState<SavedView[] | null>(null);
  const [members, setMembers] = useState<MentionableMember[]>([]);
  const [projectWork, setProjectWork] = useState<PlanningSnapshot | null>(null);
  const [selectedView, setSelectedView] = useState("");
  const [name, setName] = useState("");
  const [savingView, setSavingView] = useState(false);
  const [error, setError] = useState("");
  const [workError, setWorkError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const projectColumns = projectWork?.columns ?? columns;
  const columnsById = new Map(
    projectColumns.map((column) => [column.column_id, column])
  );
  const teamsById = new Map(teams.map((team) => [team.team_id, team.name]));
  const today = dateKey(new Date());
  const filtered = (projectWork?.tasks ?? []).filter((task) =>
    matches(
      task,
      filters,
      today,
      columnsById.get(task.column_id)?.is_done ?? false
    )
  );
  const versionKey = tasks
    .map((task) => `${task.task_id}:${task.version}`)
    .join(",");

  useEffect(() => {
    let current = true;
    listSavedViews(projectId).then(
      (result) => {
        if (current) setViews(result);
      },
      (cause: unknown) => {
        if (current)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load saved views."
          );
      }
    );
    return () => {
      current = false;
    };
  }, [projectId, retry]);

  useEffect(() => {
    let current = true;
    listMentionableMembers(projectId).then(
      (result) => {
        if (current) setMembers(result);
      },
      (cause: unknown) => {
        if (!current) return;
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status))
          setMembers([]);
        setError("Unable to load project members.");
      }
    );
    return () => {
      current = false;
    };
  }, [projectId, retry, revision]);

  useEffect(() => {
    let current = true;
    getPlanning(projectId).then(
      (result) => {
        if (!current) return;
        setProjectWork(result);
        setWorkError("");
      },
      (cause: unknown) => {
        if (!current) return;
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status))
          setProjectWork(null);
        setWorkError("Unable to load project work.");
      }
    );
    return () => {
      current = false;
    };
  }, [projectId, retry, versionKey, revision]);

  function updateFilter<K extends keyof WorkFilters>(
    key: K,
    value: WorkFilters[K]
  ) {
    setFilters((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
  }

  function choose(viewId: string) {
    const view = views?.find((candidate) => candidate.view_id === viewId);
    setSelectedView(view?.view_id ?? "");
    setName(view?.name ?? "");
    setFilters(view?.filters ?? {});
    setNotice("");
  }

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await operation();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update this view."
      );
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(async () => {
      const view = await saveView(
        projectId,
        name,
        filters,
        selectedView || undefined
      );
      setViews((current) =>
        [
          ...(current ?? []).filter((entry) => entry.view_id !== view.view_id),
          view,
        ].sort((left, right) => left.name.localeCompare(right.name))
      );
      setSelectedView(view.view_id);
      setName(view.name);
      setNotice("View saved.");
      setSavingView(false);
    });
  }

  return (
    <section
      className="flex flex-1 flex-col gap-4 border-t pt-5"
      aria-labelledby={`${id}-title`}
    >
      <h2 id={`${id}-title`} className="sr-only">
        Project views
      </h2>
      <PageToolbar
        action={actions}
        onRefresh={onRefresh}
        search={{
          label: "Search tasks",
          value: filters.q ?? "",
          onChange: (value) => updateFilter("q", value),
          maxLength: 200,
        }}
        reset={{
          label: "Clear filters",
          disabled: !Object.values(filters).some(Boolean),
          onClick: () => setFilters({}),
        }}
      />
      {(error || workError) && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error || workError}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setError("");
                setWorkError("");
                setRetry((count) => count + 1);
              }}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3 rounded-lg border p-4">
        <FieldGroup className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field>
            <FieldLabel htmlFor={`${id}-team`}>Team</FieldLabel>
            <FormCombobox
              id={`${id}-team`}
              name="team"
              value={filters.team_id ?? ""}
              onValueChange={(nextValue) => updateFilter("team_id", nextValue)}
              options={[
                { value: "", label: "All teams" },
                ...teams.map((team) => ({
                  value: team.team_id,
                  label: team.name,
                })),
              ]}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-column`}>Status</FieldLabel>
            <FormCombobox
              id={`${id}-column`}
              name="status"
              value={filters.column_id ?? ""}
              onValueChange={(nextValue) =>
                updateFilter("column_id", nextValue)
              }
              options={[
                { value: "", label: "All statuses" },
                ...projectColumns.map((column) => ({
                  value: column.column_id,
                  label: column.name,
                })),
              ]}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-priority`}>Priority</FieldLabel>
            <FormCombobox
              id={`${id}-priority`}
              name="priority"
              value={filters.priority ?? ""}
              onValueChange={(nextValue) =>
                updateFilter(
                  "priority",
                  priorities.find((priority) => priority === nextValue)
                )
              }
              options={[
                { value: "", label: "All priorities" },
                ...priorities.map((priority) => ({
                  value: priority,
                  label: priority[0]?.toUpperCase() + priority.slice(1),
                })),
              ]}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-assignee`}>Assignee</FieldLabel>
            <FormCombobox
              id={`${id}-assignee`}
              name="assignee"
              value={filters.assignee_id ?? ""}
              onValueChange={(nextValue) =>
                updateFilter("assignee_id", nextValue)
              }
              options={[
                { value: "", label: "All assignees" },
                { value: "unassigned", label: "Unassigned" },
                ...(filters.assignee_id &&
                filters.assignee_id !== "unassigned" &&
                !members.some(
                  ({ member_id }) => member_id === filters.assignee_id
                )
                  ? [
                      {
                        value: filters.assignee_id,
                        label: "Unavailable assignee",
                      },
                    ]
                  : []),
                ...members.map((member) => ({
                  value: member.member_id,
                  label: member.name,
                })),
              ]}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-due`}>Due date</FieldLabel>
            <FormCombobox
              id={`${id}-due`}
              name="due-state"
              value={filters.due ?? ""}
              onValueChange={(nextValue) =>
                updateFilter(
                  "due",
                  (["scheduled", "overdue", "unscheduled"] as const).find(
                    (due) => due === nextValue
                  )
                )
              }
              options={[
                { value: "", label: "Any date" },
                { value: "scheduled", label: "Scheduled" },
                { value: "overdue", label: "Overdue" },
                { value: "unscheduled", label: "Unscheduled" },
              ]}
            />
          </Field>
        </FieldGroup>
        <div className="flex flex-wrap items-end gap-2 border-t pt-3">
          <FieldGroup className="min-w-40 flex-1">
            <Field>
              <FieldLabel htmlFor={`${id}-view`}>Saved view</FieldLabel>
              <FormCombobox
                id={`${id}-view`}
                name="saved-view"
                value={selectedView}
                onValueChange={(nextValue) => choose(nextValue)}
                disabled={busy || views === null}
                options={[
                  { value: "", label: "New view" },
                  ...(views ?? []).map((view) => ({
                    value: view.view_id,
                    label: view.name,
                  })),
                ]}
              />
            </Field>
          </FieldGroup>
          <RecordDialog
            open={savingView}
            onOpenChange={(open) => {
              if (open) setError("");
              setSavingView(open);
            }}
            title={selectedView ? "Edit saved view" : "New saved view"}
            description="Save these task filters under a name."
            trigger={
              <Button
                type="button"
                variant="outline"
                disabled={busy || views === null}
              >
                {selectedView ? "Edit saved view" : "New saved view"}
              </Button>
            }
          >
            {error && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form className="flex flex-col gap-3" onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor={`${id}-view-name`}>View name</FieldLabel>
                  <Input
                    id={`${id}-view-name`}
                    placeholder="My open tasks"
                    name="view-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="off"
                    required
                    maxLength={100}
                  />
                </Field>
              </FieldGroup>
              <Button type="submit" className="self-start" disabled={busy} aria-busy={busy}>
                {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
                Save view
              </Button>
            </form>
          </RecordDialog>
          {selectedView && (
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Delete saved view “${name}”?`)) return;
                void run(async () => {
                  await deleteSavedView(projectId, selectedView);
                  setViews(
                    (current) =>
                      current?.filter(
                        (view) => view.view_id !== selectedView
                      ) ?? []
                  );
                  choose("");
                  setNotice("View deleted.");
                });
              }}
            >
              Delete view
            </Button>
          )}
        </div>
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        )}
      </div>
      <Tabs defaultValue="list" className="flex-1">
        <TabsList variant="line" aria-label="Project work views">
          <TabsTrigger value="list">Task list</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="planning">Delivery plan</TabsTrigger>
        </TabsList>
        <TabsContent value="list" className="flex flex-col pt-2">
          {!projectWork && !workError && (
            <Skeleton className="h-32 w-full" role="status" aria-label="Loading project tasks" />
          )}
          {projectWork &&
            (filtered.length === 0 ? (
              <NoData
                fill
                text={
                  projectWork.tasks.length
                    ? "No tasks match these filters."
                    : "There are no tasks in this project."
                }
              />
            ) : (
              <ul className="divide-y border-y">
                {filtered.map((task) => (
                  <li
                    key={task.task_id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2"
                  >
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      <TaskTitle task={task} onOpenTask={onOpenTask} />
                    </span>
                    <span className="max-w-full wrap-anywhere text-muted-foreground">
                      {teamsById.get(task.team_id) ?? "Team"}
                    </span>
                    <span className="max-w-full wrap-anywhere text-muted-foreground">
                      {columnsById.get(task.column_id)?.name ?? "No status"}
                    </span>
                    {task.due_date && (
                      <time dateTime={task.due_date}>
                        {dayFormat.format(new Date(task.due_date))}
                      </time>
                    )}
                  </li>
                ))}
              </ul>
            ))}
        </TabsContent>
        <TabsContent value="calendar" className="pt-2">
          {!projectWork && !workError && (
            <Skeleton className="h-64 w-full" role="status" aria-label="Loading project calendar" />
          )}
          {projectWork && (
            <ProjectCalendar tasks={filtered} onOpenTask={onOpenTask} />
          )}
        </TabsContent>
        <TabsContent value="planning" className="pt-2">
          <ProjectPlanningPanel
            projectId={projectId}
            teams={teams}
            canManage={canManage}
            onOpenTask={onOpenTask}
            versionKey={versionKey}
            revision={revision}
          />
        </TabsContent>
      </Tabs>
    </section>
  );
}

function TaskTitle({
  task,
  onOpenTask,
}: {
  task: PlanningTask;
  onOpenTask: Props["onOpenTask"];
}) {
  return onOpenTask ? (
    <Button
      type="button"
      variant="link"
      size="sm"
      className="h-auto max-w-full px-0 text-left whitespace-normal"
      onClick={() => onOpenTask(task.task_id, task.board_id)}
    >
      {task.title}
    </Button>
  ) : (
    task.title
  );
}

function ProjectCalendar({
  tasks,
  onOpenTask,
}: {
  tasks: readonly PlanningTask[];
  onOpenTask: Props["onOpenTask"];
}) {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  });
  const monthPrefix = dateKey(month).slice(0, 7);
  const dates = new Map<string, PlanningTask[]>();
  for (const task of tasks) {
    const due = task.due_date?.slice(0, 10);
    if (!due?.startsWith(monthPrefix)) continue;
    const sameDay = dates.get(due) ?? [];
    sameDay.push(task);
    dates.set(due, sameDay);
  }
  function step(offset: number) {
    setMonth(
      (date) =>
        new Date(
          Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1)
        )
    );
  }
  const daysInMonth = new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const weekdayOffset = month.getUTCDay();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold" aria-live="polite">
          {monthFormat.format(month)}
        </h3>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => step(-1)}
          >
            Previous month
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => step(1)}
          >
            Next month
          </Button>
        </div>
      </div>
      {dates.size === 0 && <NoData text="No tasks are due this month." />}
      <div className="hidden overflow-hidden rounded-lg border lg:block">
        <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-muted-foreground">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <span className="p-2" key={day}>
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {Array.from({ length: weekdayOffset }, (_, index) => (
            <div
              className="border-r border-b bg-muted/20"
              aria-hidden="true"
              key={`spacer-${index}`}
            />
          ))}
          {Array.from({ length: daysInMonth }, (_, index) => {
            const day = index + 1;
            const date = `${monthPrefix}-${String(day).padStart(2, "0")}`;
            const entries = dates.get(date) ?? [];
            return (
              <div
                className="flex min-h-20 min-w-0 flex-col gap-1 border-r border-b p-2 last:border-r-0"
                key={date}
              >
                <time
                  className="self-start font-medium tabular-nums"
                  dateTime={date}
                  aria-label={dayFormat.format(new Date(date))}
                >
                  {day}
                </time>
                {entries.length > 0 && (
                  <ul className="flex min-w-0 flex-col gap-1">
                    {entries.map((task) => (
                      <li className="wrap-break-word" key={task.task_id}>
                        <TaskTitle task={task} onOpenTask={onOpenTask} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {dates.size > 0 && (
        <ul className="divide-y border-y lg:hidden">
          {[...dates]
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([date, entries]) => (
              <li
                key={date}
                className="grid gap-2 py-3 sm:grid-cols-[8rem_1fr]"
              >
                <time className="font-medium" dateTime={date}>
                  {dayFormat.format(new Date(date))}
                </time>
                <ul className="flex min-w-0 flex-col gap-1">
                  {entries.map((task) => (
                    <li key={task.task_id} className="wrap-break-word">
                      <TaskTitle task={task} onOpenTask={onOpenTask} />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
