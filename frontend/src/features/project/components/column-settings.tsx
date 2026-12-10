import { Spinner } from "@/components/ui/spinner"
import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import type { Column } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

interface Props {
  column?: Column
  index: number
  count: number
  taskCount: number
  onSave(name: string, done: boolean): Promise<unknown>
  onReorder(position: number): Promise<unknown>
  onDelete(): Promise<unknown>
}

export function ColumnSettings({
  column,
  index,
  count,
  taskCount,
  onSave,
  onReorder,
  onDelete,
}: Props) {
  const id = useId()
  const [done, setDone] = useState(column?.is_done ?? false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update column"
      )
    } finally {
      setBusy(false)
    }
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = String(
      new FormData(event.currentTarget).get("name") ?? ""
    ).trim()
    if (name) void run(() => onSave(name, done))
    else setError("Enter a column name.")
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={save} autoComplete="off" className="flex flex-col gap-4">
        <FieldGroup className="gap-3">
          <Field>
            <FieldLabel htmlFor={id + "-name"}>Column name</FieldLabel>
            <Input
              id={id + "-name"}
              placeholder="Ready for review"
              name="name"
              required
              maxLength={150}
              defaultValue={column?.name}
            />
          </Field>
          <Field orientation="horizontal">
            <Switch
              id={id + "-done"}
              checked={done}
              onCheckedChange={setDone}
            />
            <FieldLabel htmlFor={id + "-done"}>
              Tasks here count as complete
            </FieldLabel>
          </Field>
        </FieldGroup>
        <Button type="submit" className="self-start" disabled={busy} aria-busy={busy}>
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          Save column
        </Button>
      </form>
      {column ? (
        <div className="flex flex-col gap-2 border-t pt-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || index < 1}
              onClick={() => void run(() => onReorder(index - 1))}
            >
              Move left
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || index >= count - 1}
              onClick={() => void run(() => onReorder(index + 1))}
            >
              Move right
            </Button>
            <ConfirmAction
              label="Delete column"
              detail="Remove this empty column from the board."
              onConfirm={onDelete}
              disabled={busy || taskCount > 0 || count < 2}
            />
          </div>
          {taskCount ? (
            <p className="text-sm text-muted-foreground">
              Move its tasks to another column before deleting.
            </p>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
