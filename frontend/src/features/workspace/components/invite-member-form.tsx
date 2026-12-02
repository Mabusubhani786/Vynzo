import { useState } from "react";
import type { FormEvent } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { inviteMember, type InvitationResult } from "../api.ts";

const ROLE_ITEMS = [
  { value: "ADMIN", label: "Admin" },
  { value: "EMPLOYEE", label: "Employee" },
];

interface Props {
  workspaceId: string;
  onInvited?: (result: InvitationResult) => void;
}

export function InviteMemberForm({ workspaceId, onInvited }: Props) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("EMPLOYEE");
  const [result, setResult] = useState<InvitationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    <Card className="p-4 sm:p-5">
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
            <Select items={ROLE_ITEMS} value={role} onValueChange={(value) => setRole(value ?? "EMPLOYEE")}>
              <SelectTrigger id="invite-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ROLE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Button type="submit" disabled={busy}>
            {busy ? "Sending..." : "Invite"}
          </Button>
        </FieldGroup>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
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
    </Card>
  );
}
