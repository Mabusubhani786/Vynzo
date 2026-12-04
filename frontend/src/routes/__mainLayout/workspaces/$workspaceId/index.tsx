import { Link, createFileRoute } from "@tanstack/react-router";
import { Badge } from "@/components/ui/badge";
import { PageHeading } from "@/components/page-heading";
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
    <section aria-labelledby="workspace-title" className="grid gap-6">
      <PageHeading id="workspace-title" title={workspace.name} description={workspace.description}
        action={<Badge variant="secondary">{role.role}</Badge>} />
      <Card>
        <CardHeader>
          <CardTitle>Workspace shortcuts</CardTitle>
          <CardDescription>{role.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2">
            {shortcuts.map(({ id, to, shortcut, icon: Icon }) => (
              <li key={id}>
                <Link
                  {...menuLinkOptions(to, workspace.workspace_id)!}
                  className="flex min-h-11 items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {shortcut}
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
