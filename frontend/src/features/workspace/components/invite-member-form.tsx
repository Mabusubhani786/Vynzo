import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { inviteMember, type InvitationResult, type InvitationRole } from "../api.ts";

interface Props {
  workspaceId: string;
  roles: InvitationRole[] | null;
  onInvited?: (result: InvitationResult) => void;
}

export function InviteMemberForm({ workspaceId, roles, onInvited }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [selectedRole, setSelectedRole] = useState<InvitationRole["code"] | null>(null);
  const roleItems = (roles ?? []).map(({ code, name }) => ({ value: code, label: name }));
  const role = roleItems.find(({ value }) => value === selectedRole)?.value
    ?? roleItems.find(({ value }) => value === "EMPLOYEE")?.value
    ?? roleItems[0]?.value
    ?? null;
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
    <Card className="border border-border ring-0 sm:[--card-spacing:--spacing(5)]">
      <CardHeader><CardTitle><h2 className="vynzo-section-heading">Invite a member</h2></CardTitle></CardHeader>
      <CardContent>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <FieldGroup className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
          <Field>
            <FieldLabel htmlFor="invite-first-name">First name</FieldLabel>
            <Input id="invite-first-name" required value={firstName} onChange={(event) => setFirstName(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-last-name">Last name</FieldLabel>
            <Input id="invite-last-name" required value={lastName} onChange={(event) => setLastName(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-email">Email</FieldLabel>
            <Input id="invite-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-role">Role</FieldLabel>
            <Select items={roleItems} value={role} onValueChange={setSelectedRole} disabled={roleItems.length === 0}>
              <SelectTrigger id="invite-role" className="w-full">
                <SelectValue placeholder="No roles available" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {roleItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Button type="submit" disabled={busy || !role}>
            {busy ? "Sending..." : "Invite"}
          </Button>
        </FieldGroup>
        {error || roles === null ? (
          <Alert variant="destructive">
            <AlertDescription>{error ?? "Unable to load invitation roles."}</AlertDescription>
          </Alert>
        ) : null}
        {result ? (
          <Card className="flex flex-col gap-2 bg-muted p-4" aria-live="polite">
            <p className="text-sm">Invitation created.</p>
            <code className="break-all text-xs">{result.link}</code>
            {result.temporary_password && <p className="text-sm">Temporary password <code>{result.temporary_password}</code></p>}
            <Button type="button" variant="secondary" onClick={() => void navigator.clipboard?.writeText(result.link)}>
              Copy link
            </Button>
          </Card>
        ) : null}
      </form>
      </CardContent>
    </Card>
  );
}
