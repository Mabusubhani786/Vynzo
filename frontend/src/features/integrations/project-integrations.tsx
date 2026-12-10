import { DateField } from "@/components/date-field"
import { RecordDialog } from "@/components/record-dialog"
import { NoData } from "@/components/no-data"
import { useEffect, useId, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FormCombobox } from "@/components/form-combobox"
import { Skeleton } from "@/components/ui/skeleton"
import { ConfirmAction } from "@/features/project/components/confirm-action.tsx"
import { getBoard } from "@/features/project/api.ts"
import type { Column, Team } from "@/features/project/api.ts"
import {
  createApiKey,
  createRecurrence,
  createWebhook,
  deleteApiKey,
  deleteRecurrence,
  deleteWebhook,
  downloadJson,
  exportAudit,
  exportProject,
  getIntegrations,
  importProject,
  readImportTasks,
} from "./api.ts"
import type { Integrations } from "./api.ts"

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
})
const fieldValue = (form: FormData, key: string) =>
  String(form.get(key) ?? "").trim()

export function ProjectIntegrations({
  projectId,
  workspaceId,
  columns,
  isPrimaryBoard,
  teams,
  canAudit,
  onChange,
  revision = 0,
}: {
  projectId: string
  workspaceId: string
  columns: Column[]
  isPrimaryBoard: boolean
  teams: Team[]
  canAudit: boolean
  onChange(): Promise<unknown>
  revision?: number
}) {
  const id = useId()
  const [data, setData] = useState<Integrations | null>(null)
  const [primaryColumns, setPrimaryColumns] = useState<Column[]>([])
  const recurrenceColumns = isPrimaryBoard ? columns : primaryColumns
  const [pending, setPending] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [secret, setSecret] = useState<{ label: string; value: string } | null>(
    null
  )
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState<
    "key" | "webhook" | "recurrence" | null
  >(null)
  useEffect(() => {
    let active = true
    const board = isPrimaryBoard ? Promise.resolve(null) : getBoard(projectId)
    void Promise.all([getIntegrations(projectId), board]).then(
      ([next, primary]) => {
        if (active) {
          setData(next)
          if (primary) setPrimaryColumns(primary.columns)
        }
      },
      (cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load integrations."
          )
      }
    )
    return () => {
      active = false
    }
  }, [isPrimaryBoard, projectId, retry, revision])

  const run = async (operation: () => Promise<unknown>, success: string) => {
    setPending(true)
    setError("")
    setNotice("")
    try {
      await operation()
      setNotice(success)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to complete this action."
      )
    } finally {
      setPending(false)
    }
  }

  const formAction = (
    event: FormEvent<HTMLFormElement>,
    operation: (form: FormData) => Promise<void>,
    message: string
  ) => {
    event.preventDefault()
    const form = event.currentTarget
    const values = new FormData(form)
    void run(async () => {
      await operation(values)
      setCreating(null)
      form.reset()
      setData(await getIntegrations(projectId))
    }, message)
  }

  return (
    <div className="grid min-w-0 gap-6">
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
      {error ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription className="flex flex-wrap items-center gap-2">
            {error}
            {!data ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setError("")
                  setRetry((value) => value + 1)
                }}
              >
                Retry
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}
      {secret ? (
        <Alert>
          <AlertDescription className="flex flex-col items-start gap-2">
            <strong>{secret.label}</strong>
            <span>Copy this value now. It will only be shown once.</span>
            <code className="break-all select-all">{secret.value}</code>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  void run(
                    () => navigator.clipboard.writeText(secret.value),
                    "Copied."
                  )
                }
              >
                Copy
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSecret(null)}
              >
                Dismiss
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}
      {!data && !error ? (
        <Skeleton
          className="h-28"
          role="status"
          aria-label="Loading integrations"
        />
      ) : null}
      {data ? (
        <>
          <IntegrationSection title="API keys">
            {data.keys.length ? (
              <ul className="divide-y">
                {data.keys.map((key) => (
                  <IntegrationRow key={key.key_id} label={key.name}>
                    <ConfirmAction
                      label="Revoke key"
                      detail="Requests using this key will stop working."
                      onConfirm={async () => {
                        await deleteApiKey(projectId, key.key_id)
                        setData(await getIntegrations(projectId))
                      }}
                    />
                  </IntegrationRow>
                ))}
              </ul>
            ) : (
              <NoData text="No active API keys." />
            )}
            <RecordDialog
              open={creating === "key"}
              onOpenChange={(open) => {
                if (open) setError("")
                setCreating(open ? "key" : null)
              }}
              title="New API key"
              description="Name the key before generating it."
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className="self-start"
                  disabled={pending}
                >
                  New API key
                </Button>
              }
            >
              {error && (
                <Alert role="alert" variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <form
                autoComplete="off"
                onSubmit={(event) =>
                  formAction(
                    event,
                    async (form) => {
                      const key = await createApiKey(
                        projectId,
                        fieldValue(form, "name")
                      )
                      setSecret({ label: "API key", value: key.token })
                    },
                    "API key created."
                  )
                }
                className="flex flex-col gap-3"
              >
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor={id + "-key"}>Key name</FieldLabel>
                    <Input
                      id={id + "-key"}
                      placeholder="Reporting integration"
                      name="name"
                      required
                      maxLength={100}
                    />
                  </Field>
                </FieldGroup>
                <Button type="submit" className="self-start" disabled={pending}>
                  Create key
                </Button>
              </form>
            </RecordDialog>
          </IntegrationSection>
          <IntegrationSection title="Webhooks">
            {data.hooks.length ? (
              <ul className="divide-y">
                {data.hooks.map((hook) => (
                  <IntegrationRow key={hook.hook_id} label={hook.url}>
                    <ConfirmAction
                      label="Delete webhook"
                      detail="Future project events will stop reaching this endpoint."
                      onConfirm={async () => {
                        await deleteWebhook(projectId, hook.hook_id)
                        setData(await getIntegrations(projectId))
                      }}
                    />
                  </IntegrationRow>
                ))}
              </ul>
            ) : (
              <NoData text="No webhooks configured." />
            )}
            {data.webhookOrigins.length ? (
              <RecordDialog
                open={creating === "webhook"}
                onOpenChange={(open) => {
                  if (open) setError("")
                  setCreating(open ? "webhook" : null)
                }}
                title="New webhook"
                description="Enter an HTTPS endpoint on an approved origin."
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    className="self-start"
                    disabled={pending}
                  >
                    New webhook
                  </Button>
                }
              >
                {error && (
                  <Alert role="alert" variant="destructive">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                )}
                <form
                  autoComplete="off"
                  onSubmit={(event) =>
                    formAction(
                      event,
                      async (form) => {
                        const hook = await createWebhook(
                          projectId,
                          fieldValue(form, "url")
                        )
                        setSecret({
                          label: "Webhook signing secret",
                          value: hook.secret,
                        })
                      },
                      "Webhook registered."
                    )
                  }
                  className="flex flex-col gap-3"
                >
                  <FieldGroup>
                    <Field>
                      <FieldLabel htmlFor={id + "-webhook"}>
                        HTTPS endpoint
                      </FieldLabel>
                      <Input
                        id={id + "-webhook"}
                        name="url"
                        type="url"
                        required
                        maxLength={2048}
                        placeholder="https://example.com/events"
                      />
                    </Field>
                  </FieldGroup>
                  <Button
                    type="submit"
                    className="self-start"
                    disabled={pending}
                  >
                    Add webhook
                  </Button>
                </form>
              </RecordDialog>
            ) : (
              <p className="text-sm text-muted-foreground">
                Webhook creation requires an approved endpoint origin.
              </p>
            )}
            {data.webhookOrigins.length ? (
              <p className="text-sm break-words text-muted-foreground">
                Approved origins: {data.webhookOrigins.join(", ")}
              </p>
            ) : null}
          </IntegrationSection>
          <IntegrationSection title="Recurring tasks">
            {data.recurrences.length ? (
              <ul className="divide-y">
                {data.recurrences.map((item) => (
                  <IntegrationRow
                    key={item.recurrence_id}
                    label={item.title}
                    description={
                      item.halted_at
                        ? `Halted · ${item.halt_reason || "The schedule is no longer eligible."}`
                        : `Every ${item.interval_days} ${item.interval_days === 1 ? "day" : "days"} · Next: ${dateTime.format(new Date(item.next_run_at))}`
                    }
                  >
                    <ConfirmAction
                      label="Stop recurrence"
                      detail="Future occurrences will stop. Tasks already created will remain on the board."
                      onConfirm={async () => {
                        await deleteRecurrence(projectId, item.recurrence_id)
                        setData(await getIntegrations(projectId))
                      }}
                    />
                  </IntegrationRow>
                ))}
              </ul>
            ) : (
              <NoData text="No recurring tasks scheduled." />
            )}
            <RecordDialog
              open={creating === "recurrence"}
              onOpenChange={(open) => {
                if (open) setError("")
                setCreating(open ? "recurrence" : null)
              }}
              title="New recurring task"
              description="Choose a team, a column, and a schedule."
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  className="self-start"
                  disabled={pending}
                >
                  New recurring task
                </Button>
              }
            >
              {error && (
                <Alert role="alert" variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <form
                autoComplete="off"
                onSubmit={(event) =>
                  formAction(
                    event,
                    async (form) => {
                      await createRecurrence(projectId, {
                        title: fieldValue(form, "title"),
                        team_id: fieldValue(form, "team_id"),
                        column_id: fieldValue(form, "column_id"),
                        interval_days: Number(form.get("interval")),
                        next_run_at: new Date(
                          fieldValue(form, "next_run")
                        ).toISOString(),
                      })
                    },
                    "Recurring task scheduled."
                  )
                }
                className="flex flex-col gap-3"
              >
                <FieldGroup className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={id + "-title"}>Task title</FieldLabel>
                    <Input
                      id={id + "-title"}
                      placeholder="Review the weekly metrics"
                      name="title"
                      required
                      maxLength={200}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={id + "-column"}>
                      Primary board column
                    </FieldLabel>
                    <FormCombobox
                      id={id + "-column"}
                      name="column_id"
                      required
                      className="w-full"
                      options={[
                        ...recurrenceColumns.map((column) => ({
                          value: column.column_id,
                          label: column.name,
                        })),
                      ]}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={id + "-team"}>Team</FieldLabel>
                    <FormCombobox
                      id={id + "-team"}
                      name="team_id"
                      required
                      className="w-full"
                      options={[
                        ...teams.map((team) => ({
                          value: team.team_id,
                          label: team.name,
                        })),
                      ]}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={id + "-interval"}>
                      Repeat every (days)
                    </FieldLabel>
                    <Input
                      id={id + "-interval"}
                      placeholder="7"
                      name="interval"
                      type="number"
                      min={1}
                      max={365}
                      defaultValue={7}
                      required
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={id + "-run"}>
                      First occurrence
                    </FieldLabel>
                    <DateField
                      id={id + "-run"}
                      name="next_run"
                      type="datetime-local"
                      required
                    />
                  </Field>
                </FieldGroup>
                <Button
                  type="submit"
                  variant="outline"
                  className="self-start"
                  disabled={
                    pending || !teams.length || !recurrenceColumns.length
                  }
                >
                  Schedule task
                </Button>
              </form>
            </RecordDialog>
          </IntegrationSection>
        </>
      ) : null}
      <IntegrationSection title="Import and export">
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              void run(async () => {
                downloadJson(
                  await exportProject(projectId),
                  "vynzo-project.json"
                )
              }, "Project export downloaded.")
            }
          >
            Export project
          </Button>
          {canAudit ? (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  downloadJson(
                    await exportAudit(workspaceId),
                    "vynzo-workspace-audit.json"
                  )
                }, "Workspace audit downloaded.")
              }
            >
              Export workspace audit
            </Button>
          ) : null}
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) =>
            formAction(
              event,
              async (form) => {
                const file = form.get("file")
                if (
                  !(file instanceof File) ||
                  !file.size ||
                  file.size > 512_000
                )
                  throw new Error("Choose a JSON file no larger than 512 KB.")
                let document: unknown
                try {
                  document = JSON.parse(await file.text())
                } catch {
                  throw new Error("The selected file is not valid JSON.")
                }
                await importProject(projectId, readImportTasks(document))
                await onChange()
              },
              "Tasks imported."
            )
          }
        >
          <Field className="min-w-44 flex-1">
            <FieldLabel htmlFor={id + "-import"}>Task import file</FieldLabel>
            <Input
              id={id + "-import"}
              name="file"
              type="file"
              accept=".json,application/json"
              aria-describedby={id + "-import-hint"}
              required
            />
          </Field>
          <Button type="submit" variant="outline" disabled={pending}>
            Import tasks
          </Button>
        </form>
        <p id={id + "-import-hint"} className="text-sm text-muted-foreground">
          Import up to 100 tasks from the JSON file’s top-level tasks list. Each
          task needs a title, an active team ID, and a column ID from this
          project’s primary board.
        </p>
      </IntegrationSection>
    </div>
  )
}

function IntegrationSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section
      aria-labelledby={id}
      className="flex max-w-3xl flex-col gap-3 border-b pb-5 last:border-b-0"
    >
      <h3 id={id} className="text-base font-semibold">
        {title}
      </h3>
      {children}
    </section>
  )
}

function IntegrationRow({
  label,
  description,
  children,
}: {
  label: string
  description?: string
  children: ReactNode
}) {
  return (
    <li className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium break-all">{label}</p>
        {description ? (
          <p className="text-xs text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children}
    </li>
  )
}
