import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  acceptInvitation,
  validateInvitation,
  type InvitationPreview,
} from "@/features/workspace/api.ts";

export const Route = createFileRoute("/invitations/$token")({
  component: RouteComponent,
});

function RouteComponent() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void validateInvitation(token)
      .then(setPreview)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Invitation unavailable"),
      );
  }, [token]);

  return (
    <div className="flex min-h-svh items-center justify-center bg-background p-4 sm:p-6">
      <Card className="w-full max-w-md p-6">
        <h1 className="sr-only">Workspace invitation</h1>
        {preview ? (
          <div className="mt-4 flex flex-col gap-3 text-sm">
            <p>
              You were invited to <strong>{preview.workspace_name}</strong> as{" "}
              <strong>{preview.role_code}</strong>.
            </p>
            <p className="text-muted-foreground">{preview.email}</p>
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await acceptInvitation(token);
                  await navigate({ to: "/workspaces" });
                } catch (cause) {
                  setError(cause instanceof Error ? cause.message : "Unable to accept");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Joining..." : "Accept invitation"}
            </Button>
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
