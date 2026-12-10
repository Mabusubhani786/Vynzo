import { Spinner } from "@/components/ui/spinner";
import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormCombobox } from "@/components/form-combobox";
import {
  inviteMember,
  type InvitationResult,
  type InvitationRole,
} from "../api.ts";

interface Props {
  workspaceId: string;
  roles: InvitationRole[] | null;
  onInvited?: (result: InvitationResult) => void;
}

export function InviteMemberForm({ workspaceId, roles, onInvited }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedRole, setSelectedRole] = useState<
    InvitationRole["code"] | null
  >(null);
  const roleItems = (roles ?? []).map(({ code, name }) => ({
    value: code,
    label: name,
  }));
  const role =
    roleItems.find(({ value }) => value === selectedRole)?.value ??
    roleItems.find(({ value }) => value === "EMPLOYEE")?.value ??
    roleItems[0]?.value ??
    null;
  const [result, setResult] = useState<InvitationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!role) return;
    setError(null);
    setBusy(true);
    try {
      const created = await inviteMember(workspaceId, {
        first_name: firstName,
        last_name: lastName,
        email,
        role_code: role,
      });
      setResult(created);
      setFirstName("");
      setLastName("");
      setEmail("");
      onInvited?.(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to invite");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <FieldGroup className="grid gap-3 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="invite-first-name">First name</FieldLabel>
          <Input
            id="invite-first-name"
            placeholder="Jordan"
            required
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="invite-last-name">Last name</FieldLabel>
          <Input
            id="invite-last-name"
            placeholder="Lee"
            required
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="invite-email">Email</FieldLabel>
          <Input
            id="invite-email"
            placeholder="jordan@example.com"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="invite-role">Role</FieldLabel>
          <FormCombobox
            id="invite-role"
            className="w-full"
            options={roleItems}
            value={role}
            onValueChange={(value) =>
              setSelectedRole(
                roleItems.find((item) => item.value === value)?.value ?? null
              )
            }
            placeholder="No roles available"
            disabled={roleItems.length === 0}
          />
        </Field>
        <Button type="submit" className="self-end" disabled={busy || !role} aria-busy={busy}>
          {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
          Invite
        </Button>
      </FieldGroup>
      {error || roles === null ? (
        <Alert variant="destructive">
          <AlertDescription>
            {error ?? "Unable to load invitation roles."}
          </AlertDescription>
        </Alert>
      ) : null}
      {result ? (
        <Card size="sm" className="gap-2 bg-muted px-3" aria-live="polite">
          <p className="text-sm">Invitation created.</p>
          <code className="text-xs break-all">{result.link}</code>
          {result.temporary_password && (
            <p className="text-sm">
              Temporary password <code>{result.temporary_password}</code>
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => void navigator.clipboard?.writeText(result.link)}
          >
            Copy link
          </Button>
        </Card>
      ) : null}
    </form>
  );
}
