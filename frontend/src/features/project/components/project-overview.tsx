import { useEffect, useState } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getProjectOverview, type ProjectOverview as Overview, type WorkItem } from "../api.ts"

export function ProjectOverview({ projectId, revision, onOpenTask }: {
  projectId: string
  revision: number
  onOpenTask: (taskId: string, boardId?: string) => void
}) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getProjectOverview(projectId).then(
      (result) => { if (active) { setOverview(result); setError("") } },
      () => { if (active) setError("Unable to load this project overview.") },
    )
    return () => { active = false }
  }, [projectId, revision, attempt])

  return (
    <section aria-label="Project overview" className="grid gap-4">
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error} <Button size="sm" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!overview && !error ? <p role="status">Loading project overview…</p> : null}
      {overview?.project.project_id === projectId && !error ? (
        <>
          <Card>
            <CardHeader><CardTitle>Progress</CardTitle></CardHeader>
            <CardContent className="grid gap-3">
              <p>{overview.completed} of {overview.total} leaf tasks complete · {overview.overdueCount} overdue</p>
              <p className="text-sm text-muted-foreground">
                {overview.project.visibility === "private" ? "Private project" : "Workspace project"}
                {overview.project.start_date ? ` · Starts ${overview.project.start_date.slice(0, 10)}` : ""}
                {overview.project.target_date ? ` · Target ${overview.project.target_date.slice(0, 10)}` : ""}
              </p>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {overview.statusBuckets.map((bucket) => (
                  <li key={`${bucket.board_id}:${bucket.column_id}`} className="min-w-0 rounded-md border p-3 text-sm wrap-anywhere">
                    <span className="block text-muted-foreground">{bucket.board_name}</span>
                    {bucket.name} <strong>{bucket.count}</strong>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <WorkList title="Overdue" items={overview.overdue} onOpenTask={onOpenTask} />
            <WorkList title="Recently updated" items={overview.recent} onOpenTask={onOpenTask} />
          </div>
          <Card>
            <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
            <CardContent>
              {overview.activity.length ? <ul className="divide-y">
                {overview.activity.map((entry) => (
                  <li key={entry.event_id} className="py-2 text-sm wrap-anywhere">
                    {entry.actor_name ?? "A project member"} · {entry.type.replace(/[._]/g, " ")}
                    {entry.resource?.kind === "task" && entry.resource.available && entry.resource_id ? (
                      <Button variant="link" className="h-auto max-w-full whitespace-normal wrap-anywhere" onClick={() => onOpenTask(entry.resource_id!)}>{entry.resource.label}</Button>
                    ) : entry.resource?.label ? ` · ${entry.resource.label}` : ""}
                  </li>
                ))}
              </ul> : <p className="text-sm text-muted-foreground">No activity yet.</p>}
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  )
}

function WorkList({ title, items, onOpenTask }: {
  title: string
  items: WorkItem[]
  onOpenTask: (taskId: string, boardId?: string) => void
}) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {items.length ? <ul className="divide-y">
          {items.map((item) => (
            <li key={item.task_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Button variant="link" className="h-auto whitespace-normal text-left" onClick={() => onOpenTask(item.task_id, item.board_id)}>{item.title}</Button>
              {item.due_date ? <time dateTime={item.due_date} className="text-xs text-muted-foreground">{item.due_date.slice(0, 10)}</time> : null}
            </li>
          ))}
        </ul> : <p className="text-sm text-muted-foreground">No tasks to show.</p>}
      </CardContent>
    </Card>
  )
}
