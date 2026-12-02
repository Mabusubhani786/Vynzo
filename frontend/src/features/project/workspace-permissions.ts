import { getAuthUser } from "@/lib/auth.ts"
import type { Member, Workspace } from "@/features/workspace/api.ts"

export function canManageWorkspaceProjects(
  workspace: Workspace,
  members: readonly Member[]
) {
  const userId = getAuthUser()?.user_id
  if (!userId) return false
  if (workspace.owner_user_id === userId) return true
  return members.some(
    (member) =>
      member.user_id === userId &&
      member.status === "active" &&
      ["ADMIN", "OWNER", "PROJECT_MANAGER"].includes(member.role_code)
  )
}
