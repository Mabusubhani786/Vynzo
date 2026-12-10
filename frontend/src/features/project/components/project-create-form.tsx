import { Spinner } from "@/components/ui/spinner"
import { DateField } from "@/components/date-field"
import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FormCombobox } from "@/components/form-combobox"
import { Textarea } from "@/components/ui/textarea"
import type { ProjectCreateInput, ProjectInput, Team } from "../api.ts"

type Props =
  | {
      project: ProjectInput
      teams?: never
      onSave: (input: ProjectInput) => Promise<unknown>
    }
  | {
      project?: never
      teams: Team[]
      onSave: (input: ProjectCreateInput) => Promise<unknown>
    }

export function ProjectForm(props: Props) {
  const id = useId()
  const { project, teams } = props
  const [initialTeam, setInitialTeam] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get("name") ?? "").trim()
    if (!name || busy) return
    const input: ProjectInput = {
      name,
      description: String(form.get("description") ?? "").trim(),
      visibility:
        form.get("visibility") === "private" ? "private" : "workspace",
    }
    const start = String(form.get("start") ?? "")
    const target = String(form.get("target") ?? "")
    if (start && target && target < start) {
      setError("Choose a target date on or after the start date.")
      return
    }
    if (start || project) input.start_date = start || null
    if (target || project) input.target_date = target || null
    const teamName = String(form.get("team") ?? "").trim()
    if (!props.project && !initialTeam && !teamName) {
      setError("Enter a name for the initial team.")
      return
    }
    setError(null)
    setBusy(true)
    try {
      if (props.project) await props.onSave(input)
      else if (initialTeam)
        await props.onSave({ ...input, initial_team_id: initialTeam })
      else await props.onSave({ ...input, initial_team_name: teamName })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save project"
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} autoComplete="off" className="flex flex-col gap-4">
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor={id + "-name"}>Project name</FieldLabel>
          <Input
            id={id + "-name"}
            placeholder="Website launch"
            name="name"
            required
            maxLength={150}
            defaultValue={project?.name}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={id + "-description"}>Description</FieldLabel>
          <Textarea
            id={id + "-description"}
            placeholder="Summarize the goal and scope"
            name="description"
            maxLength={5000}
            defaultValue={project?.description}
          />
        </Field>
        {teams ? (
          <Field>
            <p className="text-sm text-muted-foreground">You’ll be the project manager and lead any new initial team.</p>
            {teams.length ? (
              <>
                <FieldLabel htmlFor={id + "-team"}>Initial team</FieldLabel>
                <FormCombobox
                  id={id + "-team"}
                  value={initialTeam}
                  onValueChange={(nextValue) => setInitialTeam(nextValue)}
                  className="w-full"
                  options={[
                    { value: "", label: "Create a team" },
                    ...teams.map((team) => ({
                      value: team.team_id,
                      label: team.name,
                    })),
                  ]}
                />
              </>
            ) : null}
            {initialTeam ? null : (
              <>
                <FieldLabel htmlFor={id + "-new-team"}>
                  New team name
                </FieldLabel>
                <Input
                  id={id + "-new-team"}
                  placeholder="Product engineering"
                  name="team"
                  maxLength={150}
                  required
                />
              </>
            )}
          </Field>
        ) : null}
        <Field>
          <FieldLabel htmlFor={id + "-visibility"}>Visibility</FieldLabel>
          <FormCombobox
            id={id + "-visibility"}
            name="visibility"
            defaultValue={project?.visibility ?? "workspace"}
            className="w-full"
            options={[
              { value: "workspace", label: "Workspace members" },
              { value: "private", label: "Private" },
            ]}
          />
        </Field>
        <FieldGroup className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor={id + "-start"}>Start date</FieldLabel>
            <DateField
              id={id + "-start"}
              type="date"
              name="start"
              defaultValue={project?.start_date?.slice(0, 10)}
              readOnly={busy}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={id + "-target"}>Target date</FieldLabel>
            <DateField
              id={id + "-target"}
              type="date"
              name="target"
              defaultValue={project?.target_date?.slice(0, 10)}
              readOnly={busy}
            />
          </Field>
        </FieldGroup>
      </FieldGroup>
      {error ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button type="submit" disabled={busy} aria-busy={busy} className="self-start">
        {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
        {project ? "Save changes" : "Create project"}
      </Button>
    </form>
  )
}
