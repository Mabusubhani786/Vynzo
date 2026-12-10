import { Spinner } from "@/components/ui/spinner"
import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { ProjectBoardSummary } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

export function ProjectBoardSettings({
  board,
  onSave,
  onArchive,
}: {
  board?: ProjectBoardSummary
  onSave(name: string): Promise<unknown>
  onArchive?: () => Promise<unknown>
}) {
  const id = useId()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = String(
      new FormData(event.currentTarget).get("name") ?? ""
    ).trim()
    if (!name || busy) return
    setBusy(true)
    setError("")
    try {
      await onSave(name)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save board")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-4" onSubmit={save} autoComplete="off">
        <Field>
          <FieldLabel htmlFor={id + "-name"}>Board name</FieldLabel>
          <Input
            id={id + "-name"}
            placeholder="Launch board"
            name="name"
            defaultValue={board?.name}
            required
            maxLength={150}
          />
        </Field>
        <Button type="submit" disabled={busy} aria-busy={busy} className="self-start">
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          Save board
        </Button>
      </form>
      {onArchive ? (
        <div>
          <ConfirmAction
            label="Archive board"
            detail="Empty the board before archiving it."
            onConfirm={onArchive}
            disabled={busy}
          />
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
