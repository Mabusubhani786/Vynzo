import { Skeleton } from "@/components/ui/skeleton"
import { PageToolbar } from "@/components/page-toolbar"
import { NoData } from "@/components/no-data"
import { matchesSearch } from "@/lib/utils"
import { useEffect, useState, type ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { getProjectOverview, type ProjectOverview as Overview, type WorkItem } from "../api.ts"

export function ProjectOverview({ projectId, revision, onOpenTask, actions, onRefresh }: {
  projectId: string
  revision: number
  actions: ReactNode
  onRefresh: () => Promise<unknown>
  onOpenTask: (taskId: string, boardId?: string) => void
}) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [error, setError] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState("")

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
      <PageToolbar action={actions} onRefresh={onRefresh}
        search={{ label: "Search overview tasks", value: query, onChange: setQuery }} />
      {error ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>
            {error} <Button size="sm" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {!overview && !error ? <Skeleton className="h-40 w-full" role="status" aria-label="Loading project overview" /> : null}
      {overview?.project.project_id === projectId && !error ? (
        <>
          <Card size="sm">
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
            <WorkList title="Overdue" items={overview.overdue} query={query} onOpenTask={onOpenTask} />
            <WorkList title="Recently updated" items={overview.recent} query={query} onOpenTask={onOpenTask} />
          </div>
          <Card size="sm">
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
              </ul> : <NoData text="No activity yet." />}
            </CardContent>
          </Card>
        </>
      ) : null}
    </section>
  )
}

function WorkList({ title, items, onOpenTask, query }: {
  title: string
  items: WorkItem[]
  query: string
  onOpenTask: (taskId: string, boardId?: string) => void
}) {
  const visible = items.filter((item) => matchesSearch(query, item.title))
  return (
    <Card size="sm">
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        {visible.length ? <ul className="divide-y">
          {visible.map((item) => (
            <li key={item.task_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <Button variant="link" className="h-auto whitespace-normal text-left" onClick={() => onOpenTask(item.task_id, item.board_id)}>{item.title}</Button>
              {item.due_date ? <time dateTime={item.due_date} className="text-xs text-muted-foreground">{item.due_date.slice(0, 10)}</time> : null}
            </li>
          ))}
        </ul> : <NoData text={items.length ? "No tasks match your search." : "No tasks to show."} />}
      </CardContent>
    </Card>
  )
}
