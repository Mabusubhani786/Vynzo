import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROLE_ITEMS = [
  { value: "ADMIN", label: "Admin" },
  { value: "EMPLOYEE", label: "Employee" },
];
import { inviteMember, revokeInvitation, type InvitationResult } from "../api.ts";

interface Props {
  workspaceId: string;
  onInvited?: (result: InvitationResult) => void;
}

export function InviteMemberForm({ workspaceId, onInvited }: Props) {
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
      const created = await inviteMember(workspaceId, email, role);
      setResult(created);
      setEmail("");
      onInvited?.(created);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to invite");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        <div className="vynzo-field">
          <label htmlFor="invite-email" className="vynzo-label">Email</label>
          <Input
            id="invite-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="vynzo-field">
          <label htmlFor="invite-role" className="vynzo-label">Role</label>
          <Select
            items={ROLE_ITEMS}
            value={role}
            onValueChange={(value) => setRole(value ?? "EMPLOYEE")}
          >
            <SelectTrigger id="invite-role" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {ROLE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={busy} className="vynzo-btn">
          {busy ? "Inviting..." : "Invite"}
        </Button>
      </div>
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
      {result ? (
        <div className="vynzo-panel vynzo-panel-pad flex flex-col gap-2 bg-muted" aria-live="polite">
          <p className="text-xs text-muted-foreground">Share this single-use link:</p>
          <code className="break-all text-xs">
            {window.location.origin}/invitations/{result.token}
          </code>
          <Button
            type="button"
            className="vynzo-btn vynzo-btn-danger"
            onClick={async () => {
              await revokeInvitation(workspaceId, result.invitation.invitation_id);
              setResult(null);
            }}
          >
            Revoke invitation
          </Button>
        </div>
      ) : null}
    </form>
  );
}
