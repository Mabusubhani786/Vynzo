import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { Member } from "@/features/workspace/api.ts"
import { grantProjectAccess, revokeProjectAccess } from "../api.ts"
import type { ProjectAccessRole, ProjectGrant, ProjectRole } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

const roleNames: Record<ProjectAccessRole, string> = {
  PROJECT_MANAGER: "Project manager",
  MEMBER: "Member",
  VIEWER: "Viewer",
}

export function ProjectGrants({
  projectId,
  grants,
  members,
  roles,
  onChange,
}: {
  projectId: string
  grants: ProjectGrant[]
  members: Member[]
  roles: ProjectRole[]
  onChange(): Promise<unknown>
}) {
  const id = useId()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const allRoles = {
    ...roleNames,
    ...Object.fromEntries(roles.map((role) => [role.role_id, role.name])),
  } as Record<string, string>
  const eligible = members.filter(
    (member) => member.status === "active" && member.role_code !== "OWNER"
  )
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const memberId = String(form.get("member") ?? "")
    const role = String(form.get("role") ?? "")
    if (!memberId || busy) return
    setError(null)
    setBusy(true)
    try {
      await grantProjectAccess(projectId, memberId, role)
      await onChange()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save project access"
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="flex flex-col gap-3 border-t pt-4"
      aria-labelledby={id + "-heading"}
    >
      <h3 id={id + "-heading"} className="text-sm font-semibold">
        Project access
      </h3>
      {grants.length ? (
        <ul className="divide-y">
          {grants.map((grant) => (
            <li
              key={grant.member_id}
              className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
            >
              <div className="min-w-0">
                <p className="font-medium break-words">{grant.member_name}</p>
                <p className="text-muted-foreground">
                  {allRoles[grant.role_code] ?? "Custom role"}
                </p>
              </div>
              <ConfirmAction
                label="Remove access"
                detail={`Remove ${grant.member_name}’s explicit project access.`}
                disabled={busy}
                onConfirm={async () => {
                  await revokeProjectAccess(projectId, grant.member_id)
                  await onChange()
                }}
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No explicit project access has been granted.
        </p>
      )}
      {eligible.length ? (
        <form onSubmit={save} className="flex flex-col gap-3">
          <FieldGroup className="grid gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor={id + "-member"}>Workspace member</FieldLabel>
              <NativeSelect
                id={id + "-member"}
                name="member"
                required
                className="w-full"
              >
                <NativeSelectOption value="">
                  Choose a member
                </NativeSelectOption>
                {eligible.map((member) => (
                  <NativeSelectOption
                    key={member.member_id}
                    value={member.member_id}
                  >
                    {member.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel htmlFor={id + "-role"}>Project role</FieldLabel>
              <NativeSelect
                id={id + "-role"}
                name="role"
                defaultValue="MEMBER"
                className="w-full"
              >
                {Object.entries(allRoles).map(([role, label]) => (
                  <NativeSelectOption key={role} value={role}>
                    {label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
          </FieldGroup>
          <Button
            type="submit"
            variant="outline"
            disabled={busy}
            className="self-start"
          >
            {busy ? "Saving…" : "Save project access"}
          </Button>
        </form>
      ) : null}
      {error ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  )
}
