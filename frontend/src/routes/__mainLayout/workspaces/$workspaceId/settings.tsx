import { createFileRoute } from "@tanstack/react-router";
import { workspaceRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/settings")({
  component: WorkspaceSettingsPage,
});

function WorkspaceSettingsPage() {
  const workspace = workspaceRouteApi.useLoaderData();
  return (
    <section className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
      <h2 className="vynzo-section-title">Workspace settings</h2>
      <div className="vynzo-field">
        <span className="vynzo-label">Name</span>
        <p className="text-sm">{workspace.name}</p>
      </div>
      <div className="vynzo-field">
        <span className="vynzo-label">Description</span>
        <p className="text-sm text-muted-foreground">{workspace.description ?? "—"}</p>
      </div>
      <div className="vynzo-field">
        <span className="vynzo-label">Owner</span>
        <p className="text-sm">{workspace.owner_user_id}</p>
      </div>
      <div className="vynzo-field">
        <span className="vynzo-label">Status</span>
        <p className="text-sm">{workspace.status}</p>
      </div>
    </section>
  );
}
