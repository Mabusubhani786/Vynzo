import { Spinner } from "@/components/ui/spinner";
import { useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageHeading } from "@/components/page-heading";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { PasswordInput } from "@/components/password-input";
import { changePassword } from "@/features/workspace/api.ts";
import { useAppStore } from "@/store/app-store";

export const Route = createFileRoute("/__mainLayout/settings")({ component: RouteComponent });

function RouteComponent() {
  const member = useAppStore((store) => store.member);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password changed");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to change password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="settings-title" className="flex max-w-5xl flex-col gap-6">
      <PageHeading visuallyHidden id="settings-title" title="Settings" />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid min-w-0 gap-5">
          <Card size="sm">
            <CardHeader><CardTitle><h2 className="vynzo-section-heading">Profile</h2></CardTitle></CardHeader>
            <CardContent className="flex min-w-0 items-center gap-3">
              <Avatar><AvatarFallback>{member?.name?.charAt(0).toUpperCase() || "U"}</AvatarFallback></Avatar>
              <div className="min-w-0">
                <p className="wrap-anywhere font-medium">{member?.name ?? "—"}</p>
                <p className="wrap-anywhere text-sm text-muted-foreground">{member?.email ?? "—"}</p>
              </div>
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader className="flex items-center justify-between">
              <CardTitle><h2 className="vynzo-section-heading">Appearance</h2></CardTitle>
              <ThemeToggle />
            </CardHeader>
          </Card>
        </div>
        <Card size="sm">
          <CardHeader><CardTitle><h2 className="vynzo-section-heading">Password</h2></CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="flex flex-col gap-4">
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="current-password">Current password</FieldLabel>
                  <PasswordInput
                    id="current-password"
                    visibilityLabel="current password"
                    placeholder="Enter your current password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="new-password">New password</FieldLabel>
                  <PasswordInput
                    id="new-password"
                    visibilityLabel="new password"
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </Field>
              </FieldGroup>
              <Button type="submit" disabled={busy} aria-busy={busy} className="w-fit">
                {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
                Change password
              </Button>
            </form>
            {message ? <p role="status" className="mt-3 text-sm text-muted-foreground">{message}</p> : null}
            {error ? (
              <Alert variant="destructive" role="alert" className="mt-3">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
