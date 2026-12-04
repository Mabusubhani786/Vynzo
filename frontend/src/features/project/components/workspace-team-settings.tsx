import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { Team, TeamRole } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

export function WorkspaceTeamSettings({
  team,
  memberNames,
  canEdit,
  canArchive,
  onSave,
  onAdd,
  onRemove,
  onArchive,
}: {
  team?: Team
  memberNames: ReadonlyMap<string, string>
  canEdit: boolean
  canArchive: boolean
  onSave(name: string, description: string): Promise<unknown>
  onAdd(memberId: string, role: TeamRole): Promise<unknown>
  onRemove(memberId: string): Promise<unknown>
  onArchive(): Promise<unknown>
}) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const run = async (action: () => Promise<unknown>) => {
    setError(null)
    setBusy(true)
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update team")
    } finally {
      setBusy(false)
    }
  }

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get("name") ?? "").trim()
    const description = String(form.get("description") ?? "").trim()
    if (name) void run(() => onSave(name, description))
    else setError("Enter a team name.")
  }
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const member = String(form.get("member") ?? "")
    const role = form.get("role") === "TEAM_LEAD" ? "TEAM_LEAD" : "TEAM_MEMBER"
    if (member) void run(() => onAdd(member, role))
  }

  return (
    <div className="flex flex-col gap-4">
      {canEdit ? (
        <form
          autoComplete="off"
          onSubmit={save}
          className="flex flex-col gap-2"
        >
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={id + "-name"}>Team name</FieldLabel>
              <Input
                id={id + "-name"}
                name="name"
                required
                maxLength={150}
                defaultValue={team?.name}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor={id + "-description"}>Description</FieldLabel>
              <Textarea id={id + "-description"} name="description" defaultValue={team?.description} maxLength={5000} />
            </Field>
            <Button type="submit" className="self-start" disabled={busy}>
              {team ? "Save team" : "Create team"}
            </Button>
          </FieldGroup>
        </form>
      ) : null}
      {team ? (
        <div className="flex flex-col gap-4 border-t pt-4">
          <h3 className="text-sm font-semibold">Team members</h3>
          {team.member_ids.length ? (
            <ul className="divide-y">
              {team.member_ids.map(({ member_id, role }) => (
                <li
                  key={member_id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 text-sm"
                >
                  <span className="min-w-0 flex-1 break-words">
                    {memberNames.get(member_id) ?? "Former workspace member"}
                  </span>
                  <Badge variant="secondary">
                    {role === "TEAM_LEAD" ? "Team lead" : "Member"}
                  </Badge>
                  {canEdit ? (
                    <ConfirmAction
                      label="Remove member"
                      detail={`Remove ${memberNames.get(member_id) ?? "this member"} from the team.`}
                      onConfirm={() => onRemove(member_id)}
                      disabled={busy}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              No team members yet.
            </p>
          )}
          {canEdit && memberNames.size ? (
            <form onSubmit={add} className="flex flex-col gap-3">
              <FieldGroup className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor={id + "-member"}>
                    Workspace member
                  </FieldLabel>
                  <NativeSelect
                    id={id + "-member"}
                    name="member"
                    required
                    className="w-full"
                  >
                    <NativeSelectOption value="">
                      Choose a member
                    </NativeSelectOption>
                    {Array.from(memberNames, ([memberId, name]) => (
                      <NativeSelectOption value={memberId} key={memberId}>
                        {name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </Field>
                <Field>
                  <FieldLabel htmlFor={id + "-role"}>Role</FieldLabel>
                  <NativeSelect
                    id={id + "-role"}
                    name="role"
                    className="w-full"
                  >
                    <NativeSelectOption value="TEAM_MEMBER">
                      Member
                    </NativeSelectOption>
                    <NativeSelectOption value="TEAM_LEAD">
                      Team lead
                    </NativeSelectOption>
                  </NativeSelect>
                </Field>
              </FieldGroup>
              <Button
                type="submit"
                variant="outline"
                className="self-start"
                disabled={busy}
              >
                Save member role
              </Button>
            </form>
          ) : null}
          {canArchive ? (
            <div className="border-t pt-4">
              <ConfirmAction
                label="Archive team"
                detail="Archive this team and remove it from active teams."
                onConfirm={onArchive}
                disabled={busy}
              />
            </div>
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
