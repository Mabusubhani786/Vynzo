import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageToolbar } from "@/components/page-toolbar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { menuLinkOptions, menuLinks, roleMenu } from "@/config/menu.ts";
import { workspaceRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/")({
  component: WorkspaceOverview,
});

function WorkspaceOverview() {
  const workspace = workspaceRouteApi.useLoaderData();
  const role = roleMenu(workspace.navigationRole);
  const shortcuts = menuLinks(workspace.navigationRole, "workspace").filter((item) => item.shortcut);

  return (
    <section aria-labelledby="workspace-title" className="flex min-w-0 flex-1 flex-col gap-5">
      <PageToolbar id="workspace-title" title={workspace.name}
        action={<Badge variant="secondary">{role.role}</Badge>} />
      <Card className="flex-1">
        <CardHeader>
          <CardTitle><h2 className="vynzo-section-heading">Workspace shortcuts</h2></CardTitle>
          <CardDescription className="max-w-prose">{role.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border">
            {shortcuts.map(({ id, to, shortcut, icon: Icon }) => (
              <li key={id}>
                <Link
                  {...menuLinkOptions(to, workspace.workspace_id)!}
                  className="flex min-h-13 items-center gap-3 rounded-md px-2 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-offset-0"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted">
                    <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1 wrap-anywhere">{shortcut}</span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
