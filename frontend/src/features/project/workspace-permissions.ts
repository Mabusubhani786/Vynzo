import { getAuthMember } from "@/lib/auth.ts"
import type { Member, Workspace } from "@/features/workspace/api.ts"

export function canManageWorkspaceProjects(
  workspace: Workspace,
  members: readonly Member[]
) {
  const memberId = getAuthMember()?.member_id
  if (!memberId) return false
  if (workspace.owner_member_id === memberId) return true
  return members.some(
    (member) =>
      member.member_id === memberId &&
      member.status === "active" &&
      ["ADMIN", "OWNER", "PROJECT_MANAGER"].includes(member.role_code)
  )
}
