import { Link, Outlet, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { getWorkspace } from "@/features/workspace/api.ts";

export const workspaceRouteApi = getRouteApi("/__mainLayout/workspaces/$workspaceId");

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId")({
  loader: ({ params }) => getWorkspace(params.workspaceId),
  component: WorkspaceLayout,
});

function WorkspaceLayout() {
  const { workspaceId } = Route.useParams();
  const workspace = Route.useLoaderData();

  const tabs = [
    { to: "/workspaces/$workspaceId", label: "Overview", exact: true },
    { to: "/workspaces/$workspaceId/members", label: "Members", exact: false },
    { to: "/workspaces/$workspaceId/projects", label: "Projects", exact: false },
  ] as const;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="vynzo-page-title">{workspace.name}</h1>
        <p className="vynzo-subtitle">{workspace.description ?? "Workspace overview"}</p>
      </div>
      <nav aria-label="Workspace sections" className="flex flex-wrap gap-1 border-b border-border pb-2">
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            to={tab.to}
            params={{ workspaceId }}
            activeOptions={{ exact: tab.exact }}
            activeProps={{ className: "vynzo-nav-link-active" }}
            className="vynzo-nav-link"
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}
