import { useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth.tsx";
import { ThemeToggle } from "@/components/theme-toggle";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { changePassword } from "@/features/workspace/api.ts";

export const Route = createFileRoute("/__mainLayout/settings")({ component: RouteComponent });

function RouteComponent() {
  const { member } = useAuth();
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
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Profile</h2>
        <FieldGroup>
          <Field>
            <FieldTitle>Name</FieldTitle>
            <p className="text-sm">{member?.name ?? "—"}</p>
          </Field>
          <Field>
            <FieldTitle>Email</FieldTitle>
            <p className="text-sm">{member?.email ?? "—"}</p>
          </Field>
        </FieldGroup>
      </Card>
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Password</h2>
        <form onSubmit={submit} className="flex flex-col gap-3">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="current-password">Current password</FieldLabel>
              <Input id="current-password" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <Input id="new-password" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </Field>
          </FieldGroup>
          <Button type="submit" disabled={busy} className="w-fit">
            {busy ? "Saving..." : "Change password"}
          </Button>
        </form>
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </Card>
      <Card className="flex items-center justify-between p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Appearance</h2>
        <ThemeToggle />
      </Card>
    </div>
  );
}
