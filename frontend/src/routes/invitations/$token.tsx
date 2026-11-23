import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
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
    <div className="vynzo-hero">
      <div className="vynzo-hero-panel">
        <h1 className="vynzo-page-title">Workspace invitation</h1>
        {preview ? (
          <div className="mt-4 flex flex-col gap-3 text-sm">
            <p>
              You were invited to <strong>{preview.workspace_name}</strong> as{" "}
              <strong>{preview.role_code}</strong>.
            </p>
            <p className="text-muted-foreground">{preview.email}</p>
            <Button
              className="vynzo-btn"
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
          <p role="alert" className="vynzo-error mt-4">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
