import { request, requestWithHeaders } from "@/lib/api.ts"

interface IntegrationKey {
  key_id: string
  name: string
}
interface Webhook {
  hook_id: string
  url: string
}
interface Recurrence {
  recurrence_id: string
  title: string
  interval_days: number
  next_run_at: string
  halted_at?: string
  halt_reason?: string
}
export interface Integrations {
  keys: IntegrationKey[]
  hooks: Webhook[]
  recurrences: Recurrence[]
  webhookOrigins: string[]
}
interface ImportTask {
  title: string
  team_id: string
  column_id: string
  description?: string
}
interface RecurrenceInput {
  title: string
  team_id: string
  column_id: string
  interval_days: number
  next_run_at: string
}

const projectPath = (projectId: string) =>
  `/api/v1/projects/${encodeURIComponent(projectId)}`
const integrations = (projectId: string) =>
  `${projectPath(projectId)}/integrations`
const json = (body: object) => ({ method: "POST", body: JSON.stringify(body) })
const remove = { method: "DELETE" }

export const getIntegrations = (projectId: string) =>
  request<Integrations>(integrations(projectId))
export const createApiKey = (projectId: string, name: string) =>
  request<{ key_id: string; token: string }>(
    `${integrations(projectId)}/keys`,
    json({ name })
  )
export const deleteApiKey = (projectId: string, keyId: string) =>
  request<null>(
    `${integrations(projectId)}/keys/${encodeURIComponent(keyId)}`,
    remove
  )
export const createWebhook = (projectId: string, url: string) =>
  request<{ hook_id: string; secret: string }>(
    `${integrations(projectId)}/webhooks`,
    json({ url })
  )
export const deleteWebhook = (projectId: string, webhookId: string) =>
  request<null>(
    `${integrations(projectId)}/webhooks/${encodeURIComponent(webhookId)}`,
    remove
  )
export const createRecurrence = (projectId: string, input: RecurrenceInput) =>
  request<{ recurrence_id: string }>(
    `${integrations(projectId)}/recurrences`,
    json(input)
  )
export const deleteRecurrence = (projectId: string, recurrenceId: string) =>
  request<null>(
    `${integrations(projectId)}/recurrences/${encodeURIComponent(recurrenceId)}`,
    remove
  )
export const exportProject = (projectId: string) =>
  request<unknown>(`${projectPath(projectId)}/export`)
export const importProject = (projectId: string, tasks: ImportTask[]) =>
  request<unknown>(`${projectPath(projectId)}/import`, json({ tasks }))
export async function exportAudit(workspaceId: string) {
  const auditPath = `/api/v1/workspaces/${encodeURIComponent(workspaceId)}/audit`
  const events: unknown[] = []
  const visited = new Set<string>()
  let path: string | undefined = auditPath

  while (path) {
    if (visited.has(path)) {
      throw new Error("Unable to download the complete workspace audit.")
    }
    visited.add(path)
    const { data, headers }: { data: unknown[]; headers: Headers } =
      await requestWithHeaders<unknown[]>(path)
    for (const event of data) events.push(event)
    const link: string | null = headers.get("Link")
    path = link?.match(/<([^>]+)>;\s*rel="next"/)?.[1]
    if (link && !path?.startsWith(`${auditPath}?`)) {
      throw new Error("Unable to download the complete workspace audit.")
    }
  }

  return events
}

export function readImportTasks(document: unknown): ImportTask[] {
  const tasks =
    document && typeof document === "object" && "tasks" in document
      ? document.tasks
      : null
  if (!Array.isArray(tasks) || !tasks.length)
    throw new Error("Choose a JSON file containing a non-empty tasks list.")
  if (tasks.length > 100)
    throw new Error("Choose a file with no more than 100 tasks.")
  return tasks.map((task: unknown, index) => {
    if (
      !task ||
      typeof task !== "object" ||
      !("title" in task) ||
      typeof task.title !== "string" ||
      !task.title.trim() ||
      !("team_id" in task) ||
      typeof task.team_id !== "string" ||
      !task.team_id ||
      !("column_id" in task) ||
      typeof task.column_id !== "string" ||
      !task.column_id
    )
      throw new Error(
        `Task ${index + 1} needs a title, team_id, and column_id.`
      )
    return {
      title: task.title,
      team_id: task.team_id,
      column_id: task.column_id,
      ...("description" in task && typeof task.description === "string"
        ? { description: task.description }
        : {}),
    }
  })
}

export function downloadJson(data: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
