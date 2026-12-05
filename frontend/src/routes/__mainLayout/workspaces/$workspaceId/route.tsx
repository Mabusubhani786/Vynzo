import {
  Link,
  Outlet,
  createFileRoute,
  getRouteApi,
  notFound,
  useRouter,
} from "@tanstack/react-router"
import { Alert, AlertDescription } from "@/components/ui/alert.tsx"
import { Button } from "@/components/ui/button.tsx"
import { ApiError } from "@/lib/api.ts"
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
    ]).catch((error: unknown) => {
      if (error instanceof ApiError && (error.status === 403 || error.status === 404)) throw notFound({ routeId: "__root__" })
      throw error
    })
    if (!workspace) throw notFound({ routeId: "__root__" })
    const memberId = getAuthMember()?.member_id
    const navigationRole = workspace.owner_member_id === memberId ? "OWNER"
      : members.find((member) => member.member_id === memberId && member.status === "active")?.role_code
    return { ...workspace, navigationRole }
  },
  errorComponent: WorkspaceLoadError,
  component: Outlet,
})

function WorkspaceLoadError({ reset }: { reset: () => void }) {
  const router = useRouter()
  return (
    <Alert variant="destructive">
      <AlertDescription>Unable to load this workspace.</AlertDescription>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => void router.invalidate().then(reset)}>Try again</Button>
        <Link className="vynzo-link" to="/workspaces">Workspaces</Link>
      </div>
    </Alert>
  )
}
