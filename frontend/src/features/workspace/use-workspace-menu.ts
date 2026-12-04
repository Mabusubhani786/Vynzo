import { useMatch } from "@tanstack/react-router"
import { useAppStore } from "@/store/app-store.ts"

/** Presentation only. Route loaders and the API authorize each operation. */
export function useWorkspaceMenu() {
  const workspace = useMatch({ from: "/__mainLayout/workspaces/$workspaceId", shouldThrow: false })?.loaderData
  const project = useMatch({ from: "/__mainLayout/workspaces/$workspaceId/projects/$projectId", shouldThrow: false })?.loaderData
  const teams = useMatch({ from: "/__mainLayout/workspaces/$workspaceId/teams", shouldThrow: false })?.loaderData?.teams
  const memberId = useAppStore((state) => state.member?.member_id)
  const role = workspace?.navigationRole
  const board = project?.snapshot

  if (!workspace || !role || role === "OWNER" || role === "ADMIN") return { workspace, role }
  if (board?.can_manage) return { workspace, role: "PROJECT_MANAGER" }
  if (board && !board.can_write) return { workspace, role: "VIEWER" }
  if ((board?.teams ?? teams)?.some((team) => team.status === "active" &&
      team.member_ids.some((member) => member.member_id === memberId && member.role === "TEAM_LEAD"))) {
    return { workspace, role: "TEAM_LEAD" }
  }
  return { workspace, role }
}
