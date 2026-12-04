import {
  Outlet,
  createFileRoute,
  getRouteApi,
} from "@tanstack/react-router"
import { getAuthUser } from "@/lib/auth.ts"
import { getWorkspace, listMembers } from "@/features/workspace/api.ts"

export const workspaceRouteApi = getRouteApi(
  "/__mainLayout/workspaces/$workspaceId"
)

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId")({
  loader: async ({ params }) => {
    const [workspace, members] = await Promise.all([
      getWorkspace(params.workspaceId),
      listMembers(params.workspaceId),
    ])
    const userId = getAuthUser()?.user_id
    const navigationRole = workspace.owner_user_id === userId ? "OWNER"
      : members.find((member) => member.user_id === userId && member.status === "active")?.role_code
    return { ...workspace, navigationRole }
  },
  component: Outlet,
})
