import { Spinner } from "@/components/ui/spinner"
import { useId, useState } from "react"
import type { FormEvent } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FormCombobox } from "@/components/form-combobox"
import {
  deleteProjectRole,
  projectPermissions,
  saveProjectRole,
} from "../api.ts"
import type { ProjectPermission, ProjectRole } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

const permissionLabels: Record<ProjectPermission, string> = {
  write_tasks: "Create, edit, and move tasks",
  delete_tasks: "Delete tasks",
  manage_columns: "Manage board columns",
}

export function ProjectRoleSettings({
  projectId,
  roles,
  onChange,
}: {
  projectId: string
  roles: ProjectRole[]
  onChange(): Promise<unknown>
}) {
  const id = useId()
  const [selectedId, setSelectedId] = useState("")
  const role = roles.find((candidate) => candidate.role_id === selectedId)
  return (
    <section
      aria-labelledby={id + "-heading"}
      className="flex flex-col gap-3 border-t pt-4"
    >
      <h3 id={id + "-heading"} className="text-sm font-semibold">
        Custom project roles
      </h3>
      <Field>
        <FieldLabel htmlFor={id + "-role"}>Role to edit</FieldLabel>
        <FormCombobox
          id={id + "-role"}
          value={selectedId}
          onValueChange={(nextValue) => setSelectedId(nextValue)}
          className="w-full"
          options={[
            { value: "", label: "Create a role" },
            ...roles.map((item) => ({ value: item.role_id, label: item.name })),
          ]}
        />
      </Field>
      <RoleForm
        key={role?.role_id ?? "new"}
        role={role}
        onSave={async (input) => {
          const saved = await saveProjectRole(projectId, input, role?.role_id)
          await onChange()
          setSelectedId(saved.role_id)
        }}
        onDelete={
          role
            ? async () => {
                await deleteProjectRole(projectId, role.role_id)
                await onChange()
                setSelectedId("")
              }
            : undefined
        }
      />
    </section>
  )
}

function RoleForm({
  role,
  onSave,
  onDelete,
}: {
  role?: ProjectRole
  onSave(input: Pick<ProjectRole, "name" | "permissions">): Promise<unknown>
  onDelete?: () => Promise<unknown>
}) {
  const id = useId()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [permissions, setPermissions] = useState(role?.permissions ?? [])
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = String(
      new FormData(event.currentTarget).get("name") ?? ""
    ).trim()
    if (!name || busy) return
    setBusy(true)
    setError("")
    try {
      await onSave({ name, permissions })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save role")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <form className="flex flex-col gap-3" onSubmit={save} autoComplete="off">
        <FieldGroup className="gap-2">
          <Field>
            <FieldLabel htmlFor={id + "-name"}>Role name</FieldLabel>
            <Input
              id={id + "-name"}
              placeholder="Content reviewer"
              name="name"
              defaultValue={role?.name}
              required
              maxLength={60}
            />
          </Field>
          {projectPermissions.map((permission) => (
            <Field key={permission} orientation="horizontal">
              <Checkbox
                id={id + permission}
                checked={permissions.includes(permission)}
                onCheckedChange={(checked) => {
                  setPermissions((current) =>
                    checked
                      ? [...current, permission]
                      : current.filter((item) => item !== permission)
                  )
                }}
              />
              <FieldLabel htmlFor={id + permission}>
                {permissionLabels[permission]}
              </FieldLabel>
            </Field>
          ))}
        </FieldGroup>
        <Button
          type="submit"
          variant="outline"
          disabled={busy}
          aria-busy={busy}
          className="self-start"
        >
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          Save role
        </Button>
      </form>
      {onDelete ? (
        <div>
          <ConfirmAction
            label="Delete role"
            detail="Reassign members who use this role before deleting it."
            onConfirm={onDelete}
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
