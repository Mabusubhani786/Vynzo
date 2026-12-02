import { Outlet, createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/projects"
)({
  component: Outlet,
})
