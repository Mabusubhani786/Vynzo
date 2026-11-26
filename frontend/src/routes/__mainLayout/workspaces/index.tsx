import { useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaces } from "@/features/workspace/context.tsx";
import { NoData } from "@/components/no-data.tsx";
import { DataCard } from "@/components/data-card.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/")({ component: RouteComponent });

function RouteComponent() {
  const { workspaces, create, loading } = useWorkspaces();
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

  if (loading) {
    return (
      <div role="status" className="flex min-h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">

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

            />
            <Button type="submit" disabled={busy} className="vynzo-btn">
              {busy ? "Creating..." : "Create"}
            </Button>
          </div>
        </div>
        {error ? <p id="workspace-error" role="alert" className="vynzo-error">{error}</p> : null}
      </form>

      {workspaces.length === 0 ? (
        <NoData text="No workspaces yet. Create your first one above." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => (
            <DataCard
              key={workspace.workspace_id}
              title={workspace.name}
              description={workspace.description}
              meta={`Status: ${workspace.status}`}
              to={`/workspaces/${workspace.workspace_id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
