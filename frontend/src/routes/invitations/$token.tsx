import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api.ts";
import { applySession } from "@/lib/auth.ts";
import { useAuth } from "@/lib/auth.tsx";
import { readSession } from "@/lib/session-token.ts";
import { useWorkspaces } from "@/features/workspace/context.tsx";
import {
  acceptInvitation,
  activateInvitation,
  validateInvitation,
  type InvitationPreview,
} from "@/features/workspace/api.ts";

export const Route = createFileRoute("/invitations/$token")({ component: RouteComponent });

const messageFor = (error: unknown): string => {
  if (error instanceof ApiError) {
    if (error.status === 410) return "This invitation has expired. Please contact the Workspace Owner to request a new invitation.";
    if (error.status === 409) return "This invitation has already been accepted. Please sign in to continue.";
    if (error.status === 403) return "This invitation is not valid for the signed-in account.";
  }
  return "This invitation link is invalid. Please check the link or contact the Workspace Owner.";
};

function RouteComponent() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { refresh } = useWorkspaces();
  const returnTo = `/invitations/${encodeURIComponent(token)}`;
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [validating, setValidating] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const session = readSession();

  useEffect(() => {
    void validateInvitation(token)
      .then((result) => {
        setPreview(result);
        setFirstName(result.first_name);
        setLastName(result.last_name);
      })
      .catch((cause) => setError(messageFor(cause)))
      .finally(() => setValidating(false));
  }, [token]);

  const activate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const result = await activateInvitation(token, {
        first_name: firstName,
        last_name: lastName,
        temporary_password: temporaryPassword,
        new_password: newPassword,
      });
      applySession(result.auth as unknown as Parameters<typeof applySession>[0]);
      void refresh().catch(() => undefined);
      await navigate({ to: "/workspaces/$workspaceId", params: { workspaceId: result.workspace.workspace_id } });
    } catch (cause) {
      setError(
        cause instanceof ApiError && cause.status === 401
          ? "The temporary password is not valid. Check the email and try again."
          : messageFor(cause),
      );
    } finally {
      setBusy(false);
    }
  };

  const accept = async () => {
    setBusy(true);
    setError(null);
    try {
      const workspace = await acceptInvitation(token);
      void refresh().catch(() => undefined);
      await navigate({ to: "/workspaces/$workspaceId", params: { workspaceId: workspace.workspace_id } });
    } catch (cause) {
      setError(messageFor(cause));
    } finally {
      setBusy(false);
    }
  };

  const canAcceptWithExistingAccount = Boolean(session && preview && session.email === preview.email);

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4 sm:p-6">
      <Card className="w-full max-w-md p-6">
        <h1 className="sr-only">Workspace invitation</h1>
        {validating && !preview && !error ? (
          <p role="status" className="text-sm text-muted-foreground">Checking invitation…</p>
        ) : null}
        {preview ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm">
              {preview.inviter_name} invited you to join <strong>{preview.workspace_name}</strong> as{" "}
              <strong>{preview.role_code}</strong>.
            </p>
            <p className="text-sm text-muted-foreground">
              This invitation expires at {new Date(preview.expires_at).toLocaleString()}.
            </p>
            {canAcceptWithExistingAccount ? (
              <Button disabled={busy} onClick={accept}>
                {busy ? "Joining..." : "Accept invitation"}
              </Button>
            ) : session ? (
              <Button variant="outline" onClick={async () => {
                try {
                  await logout();
                  await navigate({ to: "/sign-in", search: { returnTo } });
                } catch {
                  setError("Unable to switch accounts. Try again.");
                }
              }}>Sign in with the invited account</Button>
            ) : (
              <form onSubmit={activate} className="flex flex-col gap-4">
                <Link className="text-sm underline" to="/sign-in" search={{ returnTo }}>
                  Sign in to an existing account
                </Link>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="invite-first-name">First name</FieldLabel>
                    <Input id="invite-first-name" required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-last-name">Last name</FieldLabel>
                    <Input id="invite-last-name" required value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                    <Input id="invite-email" value={preview.email} readOnly aria-readonly />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-temp-password">Temporary password</FieldLabel>
                    <Input id="invite-temp-password" required type="password" value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-new-password">New password</FieldLabel>
                    <Input id="invite-new-password" required minLength={8} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                  </Field>
                </FieldGroup>
                <Button type="submit" disabled={busy}>
                  {busy ? "Activating..." : "Activate and join"}
                </Button>
              </form>
            )}
          </div>
        ) : null}
        {error ? (
          <Alert variant="destructive" className="mt-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </Card>
    </div>
  );
}
