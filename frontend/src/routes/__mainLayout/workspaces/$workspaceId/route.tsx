import {
  Outlet,
  createFileRoute,
  getRouteApi,
} from "@tanstack/react-router"
import { getAuthMember } from "@/lib/auth.ts"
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
    const memberId = getAuthMember()?.member_id
    const navigationRole = workspace.owner_member_id === memberId ? "OWNER"
      : members.find((member) => member.member_id === memberId && member.status === "active")?.role_code
    return { ...workspace, navigationRole }
  },
  component: Outlet,
})
