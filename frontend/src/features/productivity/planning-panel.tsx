import { Spinner } from "@/components/ui/spinner";
import { Skeleton } from "@/components/ui/skeleton";
import { DateField } from "@/components/date-field";
import { RecordDialog } from "@/components/record-dialog";
import { NoData } from "@/components/no-data";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormCombobox } from "@/components/form-combobox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ApiError } from "@/lib/api.ts";
import type { ProductivityTeam } from "./api.ts";
import {
  getPlanning,
  updatePlanning,
  type PlanningChange,
  type PlanningSnapshot,
  type Sprint,
} from "./planning-api.ts";
import { CapacityView, TimelineView } from "./planning-reports.tsx";

interface Props {
  projectId: string;
  teams: readonly ProductivityTeam[];
  versionKey: string;
  revision?: number;
  canManage: boolean;
  onOpenTask: ((taskId: string, boardId?: string) => void) | undefined;
}

export interface PlanningControls {
  snapshot: PlanningSnapshot;
  teams: readonly ProductivityTeam[];
  write?: ((change: PlanningChange) => Promise<boolean>) | undefined;
  busy: boolean;
  writeError?: string;
  onOpenTask?: ((taskId: string, boardId?: string) => void) | undefined;
}

export function ProjectPlanningPanel({
  projectId,
  teams,
  versionKey,
  revision = 0,
  canManage,
  onOpenTask,
}: Props) {
  const [snapshot, setSnapshot] = useState<PlanningSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;
    getPlanning(projectId).then(
      (result) => {
        if (!current) return;
        setSnapshot((active) =>
          active && active.plan.revision > result.plan.revision
            ? { ...result, plan: active.plan }
            : result
        );
      },
      (cause: unknown) => {
        if (!current) return;
        if (cause instanceof ApiError && [401, 403, 404].includes(cause.status))
          setSnapshot(null);
        setError("Unable to load planning.");
      }
    );
    return () => {
      current = false;
    };
  }, [projectId, retry, versionKey, revision]);

  async function submit(change: PlanningChange) {
    if (!snapshot || busy) return false;
    setError("");
    setBusy(true);
    try {
      const plan = await updatePlanning(
        projectId,
        snapshot.plan.revision,
        change
      );
      setSnapshot((current) => (current ? { ...current, plan } : current));
      return true;
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update planning."
      );
      if (cause instanceof ApiError && cause.status === 409) {
        setRetry((current) => current + 1);
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  const controls = snapshot && {
    snapshot,
    teams,
    busy,
    onOpenTask,
    write: canManage ? submit : undefined,
    writeError: error,
  };
  return (
    <div className="flex flex-col gap-3">
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error}{" "}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setError("");
                setRetry((current) => current + 1);
              }}
            >
              Refresh
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!controls && !error && (
        <Skeleton className="h-40 w-full" role="status" aria-label="Loading project planning" />
      )}
      {controls && (
        <Tabs defaultValue="sprints">
          <TabsList aria-label="Planning views">
            <TabsTrigger value="sprints">Sprints</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="capacity">Workload</TabsTrigger>
          </TabsList>
          <TabsContent value="sprints">
            <SprintPlanning {...controls} />
          </TabsContent>
          <TabsContent value="timeline">
            <TimelineView {...controls} />
          </TabsContent>
          <TabsContent value="capacity">
            <CapacityView {...controls} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function SprintPlanning({
  snapshot,
  write,
  busy,
  writeError,
  onOpenTask,
}: PlanningControls) {
  const id = useId();
  const [sprintId, setSprintId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const { plan, tasks } = snapshot;
  const activeSprint = plan.sprints.find(
    (sprint) => sprint.sprint_id === sprintId
  );
  const editedSprint = plan.sprints.find(
    (sprint) => sprint.sprint_id === editingId
  );
  const assignments = plan.assignments
    .filter(
      (assignment) => assignment.sprint_id === (activeSprint?.sprint_id ?? null)
    )
    .sort((left, right) => left.position - right.position);
  const tasksById = new Map(tasks.map((task) => [task.task_id, task]));

  return (
    <div className="flex flex-col gap-4 pt-2">
      <FieldGroup className="max-w-sm">
        <Field>
          <FieldLabel htmlFor={`${id}-sprint`}>Sprint or backlog</FieldLabel>
          <FormCombobox
            id={`${id}-sprint`}
            value={activeSprint?.sprint_id ?? ""}
            onValueChange={(nextValue) => setSprintId(nextValue)}
            options={[
              { value: "", label: "Backlog" },
              ...plan.sprints.map((sprint) => ({
                value: sprint.sprint_id,
                label: sprint.name,
              })),
            ]}
          />
        </Field>
      </FieldGroup>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold">
          {activeSprint?.name ?? "Backlog"}
        </h3>
        {activeSprint && (
          <p className="text-muted-foreground capitalize">
            {activeSprint.start} to {activeSprint.end} · {activeSprint.status}
          </p>
        )}
        {write && activeSprint && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditingId(activeSprint.sprint_id)}
              disabled={busy}
            >
              Edit sprint
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => {
                if (
                  !window.confirm(
                    `Delete “${activeSprint.name}” and return its tasks to the backlog?`
                  )
                )
                  return;
                write({
                  action: "delete_sprint",
                  sprint_id: activeSprint.sprint_id,
                });
                setSprintId("");
                setEditingId("");
              }}
            >
              Delete sprint
            </Button>
          </>
        )}
      </div>
      {assignments.length === 0 && <NoData text="No tasks assigned here." />}
      <ul className="divide-y">
        {assignments.map((assignment, index) => {
          const task = tasksById.get(assignment.task_id);
          if (!task) return null;
          return (
            <li
              key={task.task_id}
              className="flex flex-wrap items-center gap-2 py-2"
            >
              <div className="min-w-0 flex-1 wrap-break-word">
                {onOpenTask ? (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto px-0 whitespace-normal"
                    onClick={() => onOpenTask(task.task_id, task.board_id)}
                  >
                    {task.title}
                  </Button>
                ) : (
                  task.title
                )}
              </div>
              {write && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || index === 0}
                    aria-label={`Move ${task.title} up`}
                    onClick={() =>
                      write({
                        action: "assign_task",
                        assignment: { ...assignment, position: index - 1 },
                      })
                    }
                  >
                    Up
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || index === assignments.length - 1}
                    aria-label={`Move ${task.title} down`}
                    onClick={() =>
                      write({
                        action: "assign_task",
                        assignment: { ...assignment, position: index + 1 },
                      })
                    }
                  >
                    Down
                  </Button>
                  <FormCombobox
                    aria-label={`Sprint for ${task.title}`}
                    value={assignment.sprint_id ?? ""}
                    disabled={busy}
                    onValueChange={(nextValue) => {
                      const sprint_id = nextValue || null;
                      const position = plan.assignments.filter(
                        (entry) => entry.sprint_id === sprint_id
                      ).length;
                      write({
                        action: "assign_task",
                        assignment: {
                          task_id: task.task_id,
                          sprint_id,
                          position,
                        },
                      });
                    }}
                    options={[
                      { value: "", label: "Backlog" },
                      ...plan.sprints.map((sprint) => ({
                        value: sprint.sprint_id,
                        label: sprint.name,
                      })),
                    ]}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {write && (
        <RecordDialog
          open={editingId !== null}
          onOpenChange={(open) => setEditingId(open ? "" : null)}
          title={editedSprint ? "Edit sprint" : "New sprint"}
          description="Set the sprint dates and state."
          trigger={
            <Button type="button" variant="outline" className="self-start">
              New sprint
            </Button>
          }
        >
          {writeError && (
            <Alert role="alert" variant="destructive">
              <AlertDescription>{writeError}</AlertDescription>
            </Alert>
          )}
          <SprintForm
            key={editedSprint?.sprint_id ?? "new"}
            sprint={editedSprint}
            busy={busy}
            onCancel={() => setEditingId(null)}
            onSave={(sprint) => {
              void write({ action: "save_sprint", sprint }).then((saved) => {
                if (saved) setEditingId(null);
              });
            }}
          />
        </RecordDialog>
      )}
    </div>
  );
}

function SprintForm({
  sprint,
  busy,
  onSave,
  onCancel,
}: {
  sprint: Sprint | undefined;
  busy: boolean;
  onSave: (sprint: Sprint) => void;
  onCancel: () => void;
}) {
  const id = useId();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const start = String(data.get("start"));
    const end = String(data.get("end"));
    const status = data.get("status");
    if (status !== "planned" && status !== "active" && status !== "completed")
      return;
    onSave({
      sprint_id: sprint?.sprint_id ?? crypto.randomUUID(),
      name: String(data.get("name")),
      start,
      end,
      status,
    });
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <FieldGroup className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>Sprint name</FieldLabel>
          <Input
            id={`${id}-name`}
            placeholder="December release sprint"
            name="name"
            defaultValue={sprint?.name ?? ""}
            autoComplete="off"
            required
            maxLength={100}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-start`}>Start date</FieldLabel>
          <DateField
            id={`${id}-start`}
            name="start"
            type="date"
            defaultValue={sprint?.start ?? ""}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-end`}>End date</FieldLabel>
          <DateField
            id={`${id}-end`}
            name="end"
            type="date"
            defaultValue={sprint?.end ?? ""}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-status`}>State</FieldLabel>
          <FormCombobox
            id={`${id}-status`}
            name="status"
            defaultValue={sprint?.status ?? "planned"}
            required
            options={[
              { value: "planned", label: "Planned" },
              { value: "active", label: "Active" },
              { value: "completed", label: "Completed" },
            ]}
          />
        </Field>
      </FieldGroup>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy} aria-busy={busy}>
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          {sprint ? "Save sprint" : "Create sprint"}
        </Button>
        {sprint && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel edit
          </Button>
        )}
      </div>
    </form>
  );
}
