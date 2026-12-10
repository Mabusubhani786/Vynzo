import { Spinner } from "@/components/ui/spinner"
import { DateField } from "@/components/date-field"
import { useId, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FormCombobox } from "@/components/form-combobox"
import { Textarea } from "@/components/ui/textarea"
import { ApiError } from "@/lib/api.ts"
import { priorities } from "../api.ts"
import type { Column, Priority, Task, TaskInput, Team } from "../api.ts"
import { positionBeforeTask, tasksInColumn } from "../board-order.ts"
import { ConfirmAction } from "./confirm-action.tsx"

interface Props {
  columns: Column[]
  teams: Team[]
  tasks: Task[]
  memberNames: ReadonlyMap<string, string>
  task?: Task
  defaultColumn?: string
  defaultTeam?: string
  readOnly?: boolean
  onSave(input: TaskInput): Promise<unknown>
  onDelete?: () => Promise<unknown>
  onMove?: (column: string, position: number) => Promise<unknown>
  onReload(): Promise<unknown>
  children?: ReactNode
}

export function TaskForm({
  columns,
  teams,
  tasks,
  memberNames,
  task,
  defaultColumn,
  defaultTeam,
  readOnly,
  onSave,
  onMove,
  onDelete,
  onReload,
  children,
}: Props) {
  const id = useId()
  const [teamId, setTeamId] = useState(task?.team_id ?? defaultTeam ?? teams[0]?.team_id ?? "")
  const [assignee, setAssignee] = useState(task?.assignee_id ?? "")
  const [destination, setDestination] = useState(task?.column_id ?? "")
  const [busy, setBusy] = useState(false)
  const [moveBusy, setMoveBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const team = teams.find((item) => item.team_id === teamId)
  const assignees =
    team?.member_ids.filter(({ member_id }) => memberNames.has(member_id)) ?? []
  const siblings = task
    ? tasksInColumn(tasks, task.column_id).filter(
        (item) =>
          (item.parent_task_id ?? null) === (task.parent_task_id ?? null)
      )
    : []
  const position = siblings.findIndex(
    (sibling) => sibling.task_id === task?.task_id
  )

  const showError = (cause: unknown) => {
    setConflict(cause instanceof ApiError && cause.status === 409)
    setError(cause instanceof Error ? cause.message : "Unable to save task")
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get("title") ?? "").trim()
    const start = String(form.get("start") ?? "")
    const due = String(form.get("due") ?? "")
    const labels = [
      ...new Set(
        String(form.get("labels") ?? "")
          .split(/\r?\n/)
          .map((label) => label.trim())
          .filter(Boolean)
      ),
    ]
    if (labels.length > 12 || labels.some((label) => label.length > 40)) {
      setError(
        "Use up to 12 labels, with no more than 40 characters per label."
      )
      return
    }
    const columnId = task?.column_id ?? String(form.get("column") ?? "")
    if (!title || !columnId || !teamId || busy) return
    if (start && due && due < start) {
      setError("Choose a due date on or after the start date.")
      return
    }
    setBusy(true)
    setError(null)
    setConflict(false)
    try {
      await onSave({
        title,
        column_id: columnId,
        team_id: teamId,
        description: String(form.get("description") ?? "").trim(),
        priority: String(form.get("priority") ?? "medium") as Priority,
        labels,
        ...(task
          ? (task.assignee_id ?? "") !== assignee || task.team_id !== teamId
            ? { assignee_id: assignee || null }
            : {}
          : assignee
            ? { assignee_id: assignee }
            : {}),
        ...(start ? { start_date: start } : task ? { start_date: null } : {}),
        ...(due ? { due_date: due } : task ? { due_date: null } : {}),
      })
    } catch (cause) {
      showError(cause)
    } finally {
      setBusy(false)
    }
  }

  const move = async (columnId: string, index: number) => {
    if (!onMove || moveBusy) return
    setError(null)
    setConflict(false)
    setMoveBusy(true)
    try {
      await onMove(columnId, index)
    } catch (cause) {
      showError(cause)
    } finally {
      setMoveBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {conflict
              ? "This task may have changed elsewhere. Reload it and try again."
              : error}
            {conflict ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => void onReload().catch(showError)}
              >
                Reload task
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      <form autoComplete="off" onSubmit={save} className="flex flex-col gap-4">
        <fieldset disabled={readOnly || busy} className="flex flex-col gap-4">
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor={id + "-title"}>Title</FieldLabel>
              <Input
                id={id + "-title"}
                placeholder="Review the checkout flow"
                name="title"
                required
                maxLength={250}
                defaultValue={task?.title}
              />
            </Field>
            <FieldGroup className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor={id + "-team"}>Team</FieldLabel>
                <FormCombobox
                  id={id + "-team"}
                  name="team"
                  required
                  disabled={!task && Boolean(defaultTeam)}
                  value={teamId}
                  onValueChange={(nextValue) => {
                    const nextTeam = teams.find(
                      (item) => item.team_id === nextValue
                    )
                    setTeamId(nextValue)
                    if (
                      !nextTeam?.member_ids.some(
                        (item) => item.member_id === assignee
                      )
                    )
                      setAssignee("")
                  }}
                  className="w-full"
                  options={[
                    { value: "", label: "Choose a team" },
                    ...teams.map((item) => ({
                      value: item.team_id,
                      label: item.name,
                    })),
                  ]}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={id + "-assignee"}>Assignee</FieldLabel>
                <FormCombobox
                  id={id + "-assignee"}
                  name="assignee"
                  value={assignee}
                  onValueChange={(nextValue) => setAssignee(nextValue)}
                  className="w-full"
                  options={[
                    { value: "", label: "Unassigned" },
                    ...(assignee &&
                    !assignees.some(({ member_id }) => member_id === assignee)
                      ? [{ value: assignee, label: "Former team member" }]
                      : []),
                    ...assignees.map(({ member_id }) => ({
                      value: member_id,
                      label: memberNames.get(member_id) ?? "Workspace member",
                    })),
                  ]}
                />
              </Field>
              {task ? null : (
                <Field>
                  <FieldLabel htmlFor={id + "-column"}>Column</FieldLabel>
                  <FormCombobox
                    id={id + "-column"}
                    name="column"
                    required
                    defaultValue={defaultColumn ?? columns[0]?.column_id}
                    className="w-full"
                    options={[
                      ...columns.map((item) => ({
                        value: item.column_id,
                        label: item.name,
                      })),
                    ]}
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor={id + "-priority"}>Priority</FieldLabel>
                <FormCombobox
                  id={id + "-priority"}
                  name="priority"
                  defaultValue={task?.priority ?? "medium"}
                  className="w-full"
                  options={[
                    ...priorities.map((priority) => ({
                      value: priority,
                      label: priority[0].toUpperCase() + priority.slice(1),
                    })),
                  ]}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={id + "-start"}>Start date</FieldLabel>
                <DateField
                  id={id + "-start"}
                  name="start"
                  type="date"
                  defaultValue={task?.start_date?.slice(0, 10)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={id + "-due"}>Due date</FieldLabel>
                <DateField
                  id={id + "-due"}
                  name="due"
                  type="date"
                  defaultValue={task?.due_date?.slice(0, 10)}
                />
              </Field>
            </FieldGroup>
            <Field>
              <FieldLabel htmlFor={id + "-labels"}>Labels</FieldLabel>
              <Textarea
                id={id + "-labels"}
                placeholder={"Design\nLaunch"}
                name="labels"
                rows={2}
                aria-describedby={id + "-labels-help"}
                defaultValue={task?.labels?.join("\n")}
              />
              <p
                id={id + "-labels-help"}
                className="text-xs text-muted-foreground"
              >
                One label per line, up to 12 labels.
              </p>
            </Field>
            <Field>
              <FieldLabel htmlFor={id + "-description"}>Description</FieldLabel>
              <Textarea
                id={id + "-description"}
                placeholder="Describe the work and what done looks like"
                name="description"
                maxLength={5000}
                defaultValue={task?.description}
              />
            </Field>
          </FieldGroup>
        </fieldset>
        {!readOnly ? (
          <Button
            type="submit"
            className="self-start"
            disabled={busy || !teamId || !columns.length}
            aria-busy={busy}
          >
            {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
            {task ? "Save changes" : "Create task"}
          </Button>
        ) : null}
      </form>
      {task && onMove ? (
        <div className="flex flex-col gap-3 border-t pt-4">
          <h3 className="text-sm font-semibold">Move task</h3>
          <Field>
            <FieldLabel htmlFor={id + "-destination"}>
              Destination column
            </FieldLabel>
            <div className="flex flex-wrap items-center gap-2">
              <FormCombobox
                id={id + "-destination"}
                value={destination}
                onValueChange={(nextValue) => setDestination(nextValue)}
                className="min-w-32 flex-1"
                options={[
                  ...columns.map((column) => ({
                    value: column.column_id,
                    label: column.name,
                  })),
                ]}
              />
              <Button
                type="button"
                variant="outline"
                disabled={moveBusy || destination === task.column_id}
                onClick={() =>
                  void move(
                    destination,
                    tasksInColumn(tasks, destination).length
                  )
                }
              >
                Move to column
              </Button>
            </div>
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={moveBusy || position < 1}
              onClick={() => {
                const previous = siblings[position - 1]
                if (previous)
                  void move(
                    task.column_id,
                    positionBeforeTask(tasks, task, previous)
                  )
              }}
            >
              Move up
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                moveBusy || position < 0 || position >= siblings.length - 1
              }
              onClick={() => {
                const next = siblings[position + 1]
                if (next)
                  void move(
                    task.column_id,
                    positionBeforeTask(tasks, task, next) + 1
                  )
              }}
            >
              Move down
            </Button>
          </div>
        </div>
      ) : null}
      {children}
      {onDelete ? (
        <div className="border-t pt-4">
          <ConfirmAction
            label="Delete task"
            detail="This task will be removed from the board."
            onConfirm={onDelete}
          />
        </div>
      ) : null}
    </div>
  )
}
