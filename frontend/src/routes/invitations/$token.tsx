import { Spinner } from "@/components/ui/spinner";
import { PasswordInput } from "@/components/password-input";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth-shell";
import { PageHeading } from "@/components/page-heading";
import { Separator } from "@/components/ui/separator";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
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
  return <InvitationPage key={token} token={token} />;
}

function InvitationPage({ token }: { token: string }) {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { refresh } = useWorkspaces();
  const returnTo = `/invitations/${encodeURIComponent(token)}`;
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [validating, setValidating] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [canRetry, setCanRetry] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const session = readSession();

  useEffect(() => {
    let current = true;
    void validateInvitation(token)
      .then((result) => {
        if (!current) return;
        setPreview(result);
        setFirstName(result.first_name);
        setLastName(result.last_name);
      })
      .catch((cause: unknown) => {
        if (!current) return;
        const retryable = !(cause instanceof ApiError) || cause.status >= 500 || cause.code === "invalid_response";
        setCanRetry(retryable);
        setError(retryable ? "Unable to check this invitation. Try again." : messageFor(cause));
      })
      .finally(() => { if (current) setValidating(false); });
    return () => { current = false; };
  }, [token, attempt]);

  function handleActionError(cause: unknown, action: "activate" | "accept") {
    if (cause instanceof ApiError) {
      if (cause.status === 404 || cause.status === 410) {
        setPreview(null);
        setError(messageFor(cause));
        return;
      }
      if (cause.status === 403 || cause.status === 409 || cause.status === 422) {
        setError(cause.message);
        return;
      }
    }
    setError(action === "activate" ? "Unable to activate the invitation. Try again." : "Unable to accept the invitation. Try again.");
  }

  const activate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setPasswordError(null);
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
      if (cause instanceof ApiError && cause.status === 401) {
        setPasswordError("The temporary password is not valid. Check the email and try again.");
      } else handleActionError(cause, "activate");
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
      handleActionError(cause, "accept");
    } finally {
      setBusy(false);
    }
  };

  const canAcceptWithExistingAccount = Boolean(session && preview && session.email === preview.email);

  return (
    <AuthShell wide>
      <section aria-labelledby="invitation-title" className="flex flex-col gap-5">
        <PageHeading id="invitation-title" title="Workspace invitation" />
        {validating && !preview && !error ? (
          <Spinner aria-label="Checking invitation" />
        ) : null}
        {preview ? (
          <div className="flex flex-col gap-4">
            <p className="wrap-anywhere text-sm">
              {preview.inviter_name} invited you to join <strong>{preview.workspace_name}</strong> as{" "}
              <strong>{preview.role_code}</strong>.
            </p>
            <p className="text-sm text-muted-foreground">
              This invitation expires at {new Date(preview.expires_at).toLocaleString()}.
            </p>
            {canAcceptWithExistingAccount ? (
              <Button disabled={busy} aria-busy={busy} onClick={accept}>
                {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
                Accept invitation
              </Button>
            ) : session ? (
              <Button variant="outline" onClick={async () => {
                await logout().catch(() => undefined);
                await navigate({ to: "/sign-in", search: { returnTo } });
              }}>Sign in with the invited account</Button>
            ) : (
              <form onSubmit={activate} className="flex flex-col gap-4">
                <Separator />
                <Link className="text-sm underline" to="/sign-in" search={{ returnTo }}>
                  Sign in to an existing account
                </Link>
                <FieldGroup className="sm:grid sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="invite-first-name">First name</FieldLabel>
                    <Input id="invite-first-name" placeholder="Jordan" className="pointer-coarse:min-h-11" autoComplete="given-name" required maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-last-name">Last name</FieldLabel>
                    <Input id="invite-last-name" placeholder="Lee" className="pointer-coarse:min-h-11" autoComplete="family-name" required maxLength={100} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </Field>
                  <Field className="sm:col-span-2">
                    <FieldLabel htmlFor="invite-email">Email</FieldLabel>
                    <Input id="invite-email" placeholder="jordan@example.com" value={preview.email} readOnly aria-readonly />
                  </Field>
                  <Field data-invalid={Boolean(passwordError)}>
                    <FieldLabel htmlFor="invite-temp-password">Temporary password</FieldLabel>
                    <PasswordInput
                      id="invite-temp-password"
                      visibilityLabel="temporary password"
                      placeholder="From your invitation email"
                      autoComplete="current-password"
                      required
                      value={temporaryPassword}
                      aria-invalid={Boolean(passwordError)}
                      aria-describedby={passwordError ? "invite-temp-password-error" : undefined}
                      onChange={(e) => { setTemporaryPassword(e.target.value); setPasswordError(null); }}
                    />
                    {passwordError && <FieldError id="invite-temp-password-error" role="alert">{passwordError}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="invite-new-password">New password</FieldLabel>
                    <PasswordInput
                      id="invite-new-password"
                      visibilityLabel="new password"
                      placeholder="At least 8 characters"
                      autoComplete="new-password"
                      required
                      minLength={8}
                      maxLength={128}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </Field>
                </FieldGroup>
                <Button type="submit" className="pointer-coarse:min-h-11" disabled={busy} aria-busy={busy}>
                  {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
                  Activate and join
                </Button>
              </form>
            )}
          </div>
        ) : null}
        {error ? (
          <Alert variant="destructive" className="mt-4" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        {!preview && error && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {canRetry && <Button size="sm" variant="outline" onClick={() => {
              setError(null); setValidating(true); setAttempt((count) => count + 1);
            }}>Try again</Button>}
            <Link className="vynzo-link" to={session ? "/workspaces" : "/sign-in"}>
              {session ? "Workspaces" : "Sign in"}
            </Link>
          </div>
        )}
      </section>
    </AuthShell>
  );
}
