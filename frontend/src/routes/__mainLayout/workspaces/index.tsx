import { useState } from "react";
import type { FormEvent } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaces } from "@/features/workspace/context.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/")({ component: RouteComponent });

function RouteComponent() {
  const { workspaces, selectedId, select, create, loading } = useWorkspaces();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter a workspace name");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await create(name.trim());
      setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create workspace");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="vynzo-page-title">Workspaces</h1>
        <p className="vynzo-subtitle">Create a workspace, then invite the people who work in it.</p>
      </div>

      <form onSubmit={onSubmit} className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
        <div className="vynzo-field">
          <label htmlFor="workspace-name" className="vynzo-label">New workspace name</label>
          <div className="flex gap-2">
            <Input
              id="workspace-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "workspace-error" : undefined}
              placeholder="Product team"
              className="vynzo-input"
            />
            <Button type="submit" disabled={busy} className="vynzo-btn">
              {busy ? "Creating..." : "Create"}
            </Button>
          </div>
        </div>
        {error ? <p id="workspace-error" role="alert" className="vynzo-error">{error}</p> : null}
      </form>

      <div className="flex flex-col gap-2">
        {loading ? <p className="text-sm text-muted-foreground">Loading workspaces...</p> : null}
        {!loading && workspaces.length === 0 ? (
          <p className="vynzo-empty">No workspaces yet. Create your first one above.</p>
        ) : null}
        {workspaces.map((workspace) => (
          <div key={workspace.workspace_id} className="vynzo-row">
            <div className="min-w-0">
              <p className="font-medium">{workspace.name}</p>
              {workspace.description ? (
                <p className="text-sm text-muted-foreground">{workspace.description}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => select(workspace.workspace_id)}
                disabled={selectedId === workspace.workspace_id}
                className="vynzo-btn vynzo-btn-secondary"
              >
                {selectedId === workspace.workspace_id ? "Selected" : "Select"}
              </Button>
              <Link
                to="/workspaces/$workspaceId/projects"
                params={{ workspaceId: workspace.workspace_id }}
                className="vynzo-link"
              >
                Projects
              </Link>
              <Link
                to="/workspaces/$workspaceId/members"
                params={{ workspaceId: workspace.workspace_id }}
                className="vynzo-link"
              >
                Members
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
