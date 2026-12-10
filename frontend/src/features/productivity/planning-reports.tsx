import { DateField } from "@/components/date-field";
import { RecordDialog } from "@/components/record-dialog";
import { NoData } from "@/components/no-data";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormCombobox } from "@/components/form-combobox";
import type { PlanningControls } from "./planning-panel.tsx";
import type { Milestone } from "./planning-api.ts";

const formatDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const displayDate = (value: string) => formatDate.format(new Date(value));
const oneDay = 24 * 60 * 60 * 1000;

export function TimelineView({
  snapshot,
  write,
  busy,
  writeError,
  onOpenTask,
}: PlanningControls) {
  const id = useId();
  const { plan, tasks } = snapshot;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addingDependency, setAddingDependency] = useState(false);
  const milestone = plan.milestones.find(
    (entry) => entry.milestone_id === editingId
  );
  const taskNames = new Map(
    tasks.map(({ task_id, title }) => [task_id, title])
  );
  const scheduled = tasks
    .flatMap((task) => {
      const start = task.start_date ?? task.due_date;
      const end = task.due_date ?? task.start_date;
      return start && end
        ? [
            {
              task,
              start,
              end,
              first: new Date(start).getTime(),
              last: new Date(end).getTime(),
            },
          ]
        : [];
    })
    .sort(
      (left, right) =>
        left.first - right.first ||
        left.task.title.localeCompare(right.task.title)
    );
  const starts = scheduled.map((entry) => entry.first);
  const ends = scheduled.map((entry) => entry.last + oneDay);
  for (const entry of plan.milestones) {
    const when = new Date(entry.date).getTime();
    starts.push(when);
    ends.push(when + oneDay);
  }
  const firstDate = Math.min(...starts);
  const endDate = Math.max(...ends);
  const span = endDate - firstDate;

  return (
    <div className="flex flex-col gap-5 pt-3">
      <section
        className="flex flex-col gap-2"
        aria-labelledby={`${id}-timeline`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id={`${id}-timeline`} className="font-semibold">
            Task timeline
          </h3>
          {Number.isFinite(span) && (
            <p className="text-muted-foreground">
              {formatDate.format(firstDate)} to{" "}
              {formatDate.format(endDate - oneDay)}
            </p>
          )}
        </div>
        {scheduled.length === 0 ? (
          <NoData
            title="No tasks on the timeline"
            text="Add a task start or due date to place it on the timeline."
          />
        ) : (
          <ul className="divide-y border-y">
            {scheduled.map(({ task, start, end, first, last }) => (
              <li
                key={task.task_id}
                className="grid items-center gap-2 py-2 md:grid-cols-[minmax(8rem,1fr)_2fr]"
              >
                <div className="flex min-w-0 flex-col items-start gap-1">
                  {onOpenTask ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="link"
                      className="h-auto max-w-full px-0 text-left whitespace-normal"
                      onClick={() => onOpenTask(task.task_id, task.board_id)}
                    >
                      {task.title}
                    </Button>
                  ) : (
                    <span className="wrap-break-word">{task.title}</span>
                  )}
                  <p className="text-muted-foreground">
                    <time dateTime={start}>{displayDate(start)}</time>
                    {start !== end && (
                      <>
                        {" "}
                        to <time dateTime={end}>{displayDate(end)}</time>
                      </>
                    )}
                  </p>
                </div>
                <div
                  aria-hidden="true"
                  className="relative h-3 rounded-full bg-muted"
                >
                  <span
                    className="absolute h-full min-w-1 rounded-full bg-primary"
                    style={{
                      left: `${((first - firstDate) / span) * 100}%`,
                      width: `${((last - first + oneDay) / span) * 100}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section
        className="flex flex-col gap-3 border-t pt-4"
        aria-labelledby={`${id}-milestones`}
      >
        <h3 id={`${id}-milestones`} className="font-semibold">
          Milestones
        </h3>
        {plan.milestones.length === 0 && <NoData text="No milestones." />}
        <ul className="divide-y">
          {[...plan.milestones]
            .sort((left, right) => left.date.localeCompare(right.date))
            .map((entry) => (
              <li
                key={entry.milestone_id}
                className="flex flex-wrap items-center gap-2 py-2"
              >
                <span className="min-w-0 flex-1 wrap-break-word">
                  {entry.name}
                </span>
                <time dateTime={entry.date} className="text-muted-foreground">
                  {displayDate(entry.date)}
                </time>
                {write && (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setEditingId(entry.milestone_id)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Delete milestone “${entry.name}”?`))
                          write({
                            action: "delete_milestone",
                            milestone_id: entry.milestone_id,
                          });
                      }}
                    >
                      Delete
                    </Button>
                  </>
                )}
              </li>
            ))}
        </ul>
        {write && (
          <RecordDialog
            open={editingId !== null}
            onOpenChange={(open) => setEditingId(open ? "" : null)}
            title={milestone ? "Edit milestone" : "New milestone"}
            description="Give the milestone a name and a date."
            trigger={
              <Button type="button" variant="outline" className="self-start">
                New milestone
              </Button>
            }
          >
            {writeError && (
              <Alert role="alert" variant="destructive">
                <AlertDescription>{writeError}</AlertDescription>
              </Alert>
            )}
            <MilestoneForm
              key={milestone?.milestone_id ?? "new"}
              milestone={milestone}
              busy={busy}
              onSave={(entry) => {
                void write({ action: "save_milestone", milestone: entry }).then(
                  (saved) => {
                    if (saved) setEditingId(null);
                  }
                );
              }}
              onCancel={() => setEditingId(null)}
            />
          </RecordDialog>
        )}
      </section>
      <section
        className="flex flex-col gap-3 border-t pt-4"
        aria-labelledby={`${id}-dependencies`}
      >
        <h3 id={`${id}-dependencies`} className="font-semibold">
          Dependencies
        </h3>
        {plan.dependencies.length === 0 && (
          <NoData text="No task dependencies." />
        )}
        <ul className="divide-y">
          {plan.dependencies.map((dependency) => (
            <li
              key={`${dependency.task_id}/${dependency.depends_on}`}
              className="flex flex-wrap items-center gap-2 py-2"
            >
              <p className="min-w-0 flex-1 wrap-break-word">
                {taskNames.get(dependency.task_id)} depends on{" "}
                {taskNames.get(dependency.depends_on)}
              </p>
              {write && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm("Remove this task dependency?"))
                      write({ action: "remove_dependency", dependency });
                  }}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
        {write && tasks.length >= 2 && (
          <RecordDialog
            open={addingDependency}
            onOpenChange={setAddingDependency}
            title="New dependency"
            description="Choose a task and the work it depends on."
            trigger={
              <Button type="button" variant="outline" className="self-start">
                New dependency
              </Button>
            }
          >
            {writeError && (
              <Alert role="alert" variant="destructive">
                <AlertDescription>{writeError}</AlertDescription>
              </Alert>
            )}
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void write({
                  action: "add_dependency",
                  dependency: {
                    task_id: String(data.get("task")),
                    depends_on: String(data.get("dependency")),
                  },
                }).then((saved) => {
                  if (saved) setAddingDependency(false);
                });
              }}
            >
              <FieldGroup className="grid gap-2 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor={`${id}-task`}>Task</FieldLabel>
                  <FormCombobox
                    id={`${id}-task`}
                    name="task"
                    defaultValue=""
                    required
                    className="w-full"
                    options={[
                      { value: "", label: "Select task" },
                      ...tasks.map((task) => ({
                        value: task.task_id,
                        label: task.title,
                      })),
                    ]}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`${id}-prerequisite`}>
                    Depends on
                  </FieldLabel>
                  <FormCombobox
                    id={`${id}-prerequisite`}
                    name="dependency"
                    defaultValue=""
                    required
                    className="w-full"
                    options={[
                      { value: "", label: "Select prerequisite" },
                      ...tasks.map((task) => ({
                        value: task.task_id,
                        label: task.title,
                      })),
                    ]}
                  />
                </Field>
              </FieldGroup>
              <Button
                type="submit"
                size="sm"
                variant="outline"
                className="self-start"
                disabled={busy}
              >
                Add dependency
              </Button>
            </form>
          </RecordDialog>
        )}
      </section>
    </div>
  );
}

function MilestoneForm({
  milestone,
  busy,
  onSave,
  onCancel,
}: {
  milestone?: Milestone | undefined;
  busy: boolean;
  onSave: (milestone: Milestone) => void;
  onCancel: () => void;
}) {
  const id = useId();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSave({
          milestone_id: milestone?.milestone_id ?? crypto.randomUUID(),
          name: String(data.get("name")),
          date: String(data.get("date")),
        });
      }}
    >
      <FieldGroup className="grid gap-2 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>Milestone name</FieldLabel>
          <Input
            id={`${id}-name`}
            placeholder="Launch readiness review"
            name="name"
            defaultValue={milestone?.name ?? ""}
            autoComplete="off"
            required
            maxLength={100}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-date`}>Milestone date</FieldLabel>
          <DateField
            id={`${id}-date`}
            name="date"
            type="date"
            defaultValue={milestone?.date ?? ""}
            required
          />
        </Field>
      </FieldGroup>
      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="outline" disabled={busy}>
          {milestone ? "Save milestone" : "Add milestone"}
        </Button>
        {milestone && (
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            Cancel edit
          </Button>
        )}
      </div>
    </form>
  );
}

export function CapacityView({
  snapshot,
  teams,
  write,
  busy,
}: PlanningControls) {
  const id = useId();
  const [scope, setScope] = useState("");
  const { plan, tasks, columns } = snapshot;
  const parents = new Set(
    tasks.flatMap(({ parent_task_id }) =>
      parent_task_id ? [parent_task_id] : []
    )
  );
  const included = new Set(
    plan.assignments
      .filter((entry) => entry.sprint_id === scope)
      .map(({ task_id }) => task_id)
  );
  const leaf = tasks.filter(
    (task) =>
      !parents.has(task.task_id) && (!scope || included.has(task.task_id))
  );
  const done = new Set(
    columns.filter((column) => column.is_done).map((column) => column.column_id)
  );
  const estimates = new Map(
    plan.estimates.map(({ task_id, hours }) => [task_id, hours])
  );
  const capacity = new Map(
    plan.capacity.map(({ team_id, hours }) => [team_id, hours])
  );
  const rows = teams.map((team) => {
    const work = leaf.filter((task) => task.team_id === team.team_id);
    const remaining = work.filter((task) => !done.has(task.column_id));
    return {
      ...team,
      total: work.length,
      completed: work.length - remaining.length,
      openHours: remaining.reduce(
        (total, task) => total + (estimates.get(task.task_id) ?? 0),
        0
      ),
      unestimated: remaining.filter((task) => !estimates.has(task.task_id))
        .length,
      available: capacity.get(team.team_id),
    };
  });

  function exportWorkload() {
    const csvText = (value: string) =>
      `"${(/^[\s=+@-]/.test(value) ? "'" : "") + value.replaceAll('"', '""')}"`;
    const lines = [
      "Team,Leaf tasks,Completed,Open estimated hours,Unestimated,Capacity hours",
      ...rows.map((row) =>
        [
          csvText(row.name),
          row.total,
          row.completed,
          row.openHours,
          row.unestimated,
          row.available ?? "",
        ].join(",")
      ),
    ];
    const url = URL.createObjectURL(
      new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" })
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "project-workload.csv";
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  return (
    <div className="flex flex-col gap-4 pt-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <FieldGroup className="max-w-xs">
          <Field>
            <FieldLabel htmlFor={`${id}-scope`}>Scope</FieldLabel>
            <FormCombobox
              id={`${id}-scope`}
              value={scope}
              onValueChange={(nextValue) => setScope(nextValue)}
              options={[
                { value: "", label: "All work" },
                ...plan.sprints.map((sprint) => ({
                  value: sprint.sprint_id,
                  label: sprint.name,
                })),
              ]}
            />
          </Field>
        </FieldGroup>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={exportWorkload}
        >
          Export CSV
        </Button>
      </div>
      <p className="text-muted-foreground">
        Counts include tasks without subtasks and exclude their parents. Open
        hours use saved estimates. Capacity is the team’s planned hours.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-left tabular-nums">
          <thead>
            <tr className="border-b">
              <th scope="col" className="p-2">
                Team
              </th>
              <th scope="col" className="p-2">
                Completed
              </th>
              <th scope="col" className="p-2">
                Open hours
              </th>
              <th scope="col" className="p-2">
                Unestimated
              </th>
              <th scope="col" className="p-2">
                Capacity
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.team_id} className="border-b">
                <th scope="row" className="p-2 font-medium">
                  {row.name}
                </th>
                <td className="p-2">
                  {row.completed} / {row.total}
                </td>
                <td className="p-2">{row.openHours} h</td>
                <td className="p-2">{row.unestimated}</td>
                <td className="p-2">
                  {row.available === undefined ? "Unset" : `${row.available} h`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {write && (
        <div className="grid gap-3 sm:grid-cols-2">
          <HoursForm
            label="Estimate task"
            itemLabel="Task"
            busy={busy}
            options={leaf.map((task) => ({
              id: task.task_id,
              name: task.title,
            }))}
            onSave={(task_id, hours) =>
              write({ action: "estimate_task", estimate: { task_id, hours } })
            }
          />
          <HoursForm
            label="Set team capacity"
            itemLabel="Team"
            busy={busy}
            options={teams.map((team) => ({
              id: team.team_id,
              name: team.name,
            }))}
            onSave={(team_id, hours) =>
              write({ action: "set_capacity", capacity: { team_id, hours } })
            }
          />
        </div>
      )}
    </div>
  );
}

function HoursForm({
  label,
  itemLabel,
  options,
  busy,
  onSave,
}: {
  label: string;
  itemLabel: string;
  options: Array<{ id: string; name: string }>;
  busy: boolean;
  onSave: (id: string, hours: number) => void;
}) {
  const id = useId();
  if (options.length === 0) return null;
  return (
    <form
      className="flex flex-col gap-2 rounded-lg border p-3"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSave(String(data.get("item")), Number(data.get("hours")));
      }}
    >
      <h3 className="font-semibold">{label}</h3>
      <FieldGroup className="grid gap-2 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${id}-item`}>{itemLabel}</FieldLabel>
          <FormCombobox
            id={`${id}-item`}
            name="item"
            defaultValue=""
            className="w-full"
            required
            options={[
              { value: "", label: "Select " + itemLabel.toLowerCase() },
              ...options.map((item) => ({ value: item.id, label: item.name })),
            ]}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-hours`}>Hours</FieldLabel>
          <Input
            id={`${id}-hours`}
            placeholder="8"
            name="hours"
            type="number"
            inputMode="numeric"
            min={0}
            max={10000}
            step={1}
            required
          />
        </Field>
      </FieldGroup>
      <Button
        type="submit"
        size="sm"
        variant="outline"
        className="self-start"
        disabled={busy}
      >
        Save hours
      </Button>
    </form>
  );
}
