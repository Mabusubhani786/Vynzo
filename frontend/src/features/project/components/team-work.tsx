import { Skeleton } from "@/components/ui/skeleton"
import { NoData } from "@/components/no-data"
import { Link } from "@tanstack/react-router"
import { useEffect, useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { FormCombobox } from "@/components/form-combobox"
import { getTeamWork, type WorkItem } from "../api.ts"

export function TeamWork({
  workspaceId,
  teamId,
  memberNames,
  projectId,
  revision = 0,
}: {
  workspaceId: string
  teamId: string
  projectId?: string
  revision?: number
  memberNames: ReadonlyMap<string, string>
}) {
  const [status, setStatus] = useState("")
  const [assignee, setAssignee] = useState("")
  const [due, setDue] = useState("")
  const [group, setGroup] = useState("status")
  const [pages, setPages] = useState<string[]>([])
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof getTeamWork>
  > | null>(null)
  const [error, setError] = useState("")
  const after = pages.at(-1)

  useEffect(() => {
    let active = true
    const filters = new URLSearchParams()
    if (projectId) filters.set("project", projectId)
    if (status) filters.set("status", status)
    if (assignee) filters.set("assignee", assignee)
    if (due) filters.set("due", due)
    if (after) filters.set("after", after)
    getTeamWork(workspaceId, teamId, filters).then(
      (data) => {
        if (active) setResult(data)
      },
      () => {
        if (active) setError("Unable to load team work.")
      }
    )
    return () => {
      active = false
    }
  }, [workspaceId, teamId, projectId, revision, status, assignee, due, after, retry])

  function change(update: (value: string) => void, value: string) {
    setPages([])
    setResult(null)
    setError("")
    update(value)
  }

  const groups = new Map<string, WorkItem[]>()
  for (const task of result?.tasks ?? []) {
    const label =
      group === "status"
        ? task.column_name
        : task.assignee_id
          ? (memberNames.get(task.assignee_id) ?? "Assigned member")
          : "Unassigned"
    const items = groups.get(label) ?? []
    items.push(task)
    groups.set(label, items)
  }

  return (
    <section aria-label="Team work" className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <FormCombobox
          aria-label="Team work status"
          value={status}
          onValueChange={(nextValue) => change(setStatus, nextValue)}
          options={[
            { value: "", label: "All statuses" },
            { value: "open", label: "Open" },
            { value: "done", label: "Completed" },
          ]}
        />
        <FormCombobox
          aria-label="Team work assignee"
          value={assignee}
          onValueChange={(nextValue) => change(setAssignee, nextValue)}
          options={[
            { value: "", label: "All assignees" },
            { value: "unassigned", label: "Unassigned" },
            ...[...memberNames].map(([id, name]) => ({
              value: id,
              label: name,
            })),
          ]}
        />
        <FormCombobox
          aria-label="Team work due date"
          value={due}
          onValueChange={(nextValue) => change(setDue, nextValue)}
          options={[
            { value: "", label: "All due dates" },
            { value: "overdue", label: "Overdue" },
            { value: "scheduled", label: "Scheduled" },
            { value: "unscheduled", label: "Unscheduled" },
          ]}
        />
        <FormCombobox
          aria-label="Group team work by"
          value={group}
          onValueChange={(nextValue) => setGroup(nextValue)}
          options={[
            { value: "status", label: "Group by status" },
            { value: "assignee", label: "Group by assignee" },
          ]}
        />
      </div>
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error}{" "}
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setError("")
                setRetry(retry + 1)
              }}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : !result ? (
        <Skeleton className="h-32 w-full" role="status" aria-label="Loading team work" />
      ) : (
        <>
          <p className="text-sm">
            {result.completed} of {result.total} leaf tasks complete
          </p>
          {!result.tasks.length ? (
            <NoData text="No work matches these filters." />
          ) : null}
          {[...groups].map(([label, items]) => (
            <section key={label} className="grid gap-1">
              <h3 className="font-medium">{label}</h3>
              <ul className="divide-y rounded-md border">
                {items.map((task) => (
                  <li key={task.task_id} className="grid gap-1 p-3 text-sm">
                    <Link
                      className="font-medium underline-offset-4 hover:underline"
                      to="/workspaces/$workspaceId/projects/$projectId"
                      params={{ workspaceId, projectId: task.project_id }}
                      search={{ board: task.board_id, task: task.task_id, ...(projectId ? { view: "teams", team: teamId } : {}) }}
                    >
                      {task.title}
                    </Link>
                    <span className="text-muted-foreground">
                      {task.project_name} · {task.column_name}
                      {task.parent_title
                        ? ` · Subtask of ${task.parent_title}`
                        : task.leaf
                          ? ""
                          : " · Parent task"}
                      {task.overdue ? " · Overdue" : ""}
                      {task.due_date
                        ? ` · Due ${task.due_date.slice(0, 10)}`
                        : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <div className="flex gap-2">
            {pages.length > 0 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null)
                  setPages(pages.slice(0, -1))
                }}
              >
                Previous page
              </Button>
            ) : null}
            {result.next ? (
              <Button
                variant="outline"
                onClick={() => {
                  setResult(null)
                  setPages([...pages, result.next!])
                }}
              >
                Next page
              </Button>
            ) : null}
          </div>
        </>
      )}
    </section>
  )
}
