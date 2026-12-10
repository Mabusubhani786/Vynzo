import { createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { roleMenu } from "@/config/menu.ts";
import { workspaceRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/")({
  component: WorkspaceOverview,
});

function WorkspaceOverview() {
  const workspace = workspaceRouteApi.useLoaderData();
  const role = roleMenu(workspace.navigationRole);

  return (
    <section aria-labelledby="workspace-title" className="flex min-w-0 flex-col gap-2">
      <header className="flex flex-wrap items-center gap-2">
        <h1 id="workspace-title" className="text-xl font-semibold tracking-tight wrap-anywhere">
          {workspace.name}
        </h1>
        <Badge variant="secondary">{role.role}</Badge>
      </header>
      <p className="max-w-prose text-sm text-muted-foreground">{role.description}</p>
    </section>
  );
}
