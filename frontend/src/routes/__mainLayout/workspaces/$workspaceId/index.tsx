import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { workspaceRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/")({
  component: WorkspaceOverview,
});

function WorkspaceOverview() {
  const { workspaceId } = Route.useParams();
  const workspace = workspaceRouteApi.useLoaderData();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Card className="flex flex-col gap-2 p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Details</h2>
        <p className="text-sm text-muted-foreground">Owner: {workspace.owner_user_id}</p>
        <p className="text-sm text-muted-foreground">Status: {workspace.status}</p>
      </Card>
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Next steps</h2>
        <Button nativeButton={false} variant="link" size="sm" className="h-auto w-fit p-0" render={<Link to="/workspaces/$workspaceId/projects" params={{ workspaceId }} />}>
          Browse projects
        </Button>
        <Button nativeButton={false} variant="link" size="sm" className="h-auto w-fit p-0" render={<Link to="/workspaces/$workspaceId/members" params={{ workspaceId }} />}>
          Manage members
        </Button>
        <Button nativeButton={false} variant="link" size="sm" className="h-auto w-fit p-0" render={<Link to="/workspaces/$workspaceId/settings" params={{ workspaceId }} />}>
          Workspace settings
        </Button>
      </Card>
    </div>
  );
}
