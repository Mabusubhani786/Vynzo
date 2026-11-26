import { Link } from "@tanstack/react-router";
import { createFileRoute } from "@tanstack/react-router";
import { workspaceRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/")({
  component: WorkspaceOverview,
});

function WorkspaceOverview() {
  const { workspaceId } = Route.useParams();
  const workspace = workspaceRouteApi.useLoaderData();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="vynzo-panel vynzo-panel-pad flex flex-col gap-2">
        <h2 className="vynzo-section-title">Details</h2>
        <p className="text-sm text-muted-foreground">Owner: {workspace.owner_user_id}</p>
        <p className="text-sm text-muted-foreground">Status: {workspace.status}</p>
      </section>
      <section className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
        <h2 className="vynzo-section-title">Next steps</h2>
        <Link to="/workspaces/$workspaceId/projects" params={{ workspaceId }} className="vynzo-link">
          Browse projects
        </Link>
        <Link to="/workspaces/$workspaceId/members" params={{ workspaceId }} className="vynzo-link">
          Manage members
        </Link>
        <Link to="/workspaces/$workspaceId/settings" params={{ workspaceId }} className="vynzo-link">
          Workspace settings
        </Link>
      </section>
    </div>
  );
}
