import {
  Link,
  Outlet,
  createFileRoute,
  getRouteApi,
} from "@tanstack/react-router"
import { buttonVariants } from "@/components/ui/button"
import { getWorkspace } from "@/features/workspace/api.ts"

export const workspaceRouteApi = getRouteApi(
  "/__mainLayout/workspaces/$workspaceId"
)

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId")({
  loader: ({ params }) => getWorkspace(params.workspaceId),
  component: WorkspaceLayout,
})

function WorkspaceLayout() {
  const { workspaceId } = Route.useParams()

  const tabs = [
    { to: "/workspaces/$workspaceId", label: "Overview", exact: true },
    { to: "/workspaces/$workspaceId/members", label: "Member", exact: false },
    {
      to: "/workspaces/$workspaceId/projects",
      label: "Projects",
      exact: false,
    },
    { to: "/workspaces/$workspaceId/teams", label: "Teams", exact: true },
    { to: "/workspaces/$workspaceId/settings", label: "Setting", exact: false },
  ] as const

  return (
    <div className="flex flex-col gap-5">
      <nav
        aria-label="Workspace sections"
        className="flex flex-wrap gap-1 border-b border-border pb-2"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.label}
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            to={tab.to}
            params={{ workspaceId }}
            activeOptions={{ exact: tab.exact }}
            activeProps={{ className: "bg-accent text-accent-foreground" }}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
