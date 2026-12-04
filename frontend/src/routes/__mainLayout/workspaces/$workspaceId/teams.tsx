import { useState } from "react"
import { createFileRoute, useRouter } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { NoData } from "@/components/no-data.tsx"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TeamWork } from "@/features/project/components/team-work.tsx"
import { Skeleton } from "@/components/ui/skeleton"
import {
  addTeamMember,
  archiveTeam,
  createTeam,
  listWorkspaceTeams,
  removeTeamMember,
  renameTeam,
} from "@/features/project/api.ts"
import { WorkspaceTeamSettings } from "@/features/project/components/workspace-team-settings.tsx"
import { canManageWorkspaceProjects } from "@/features/project/workspace-permissions.ts"
import { listMembers } from "@/features/workspace/api.ts"
import { getAuthMember } from "@/lib/auth.ts"
import { workspaceRouteApi } from "./route.tsx"

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/teams"
)({
  loader: async ({ params: { workspaceId } }) => {
    const [teams, members] = await Promise.all([
      listWorkspaceTeams(workspaceId),
      listMembers(workspaceId),
    ])
    return { teams, members }
  },
  pendingComponent: () => (
    <Skeleton className="h-52" role="status" aria-label="Loading teams" />
  ),
  component: WorkspaceTeamsPage,
})

function WorkspaceTeamsPage() {
  const { workspaceId } = Route.useParams()
  const { teams, members } = Route.useLoaderData()
  const workspace = workspaceRouteApi.useLoaderData()
  const router = useRouter()
  const [selection, setSelection] = useState<{ teamId?: string } | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const team = teams.find(
    (candidate) => candidate.team_id === selection?.teamId
  )
  const activeTeams = teams.filter((candidate) => candidate.status === "active")
  const canManage = canManageWorkspaceProjects(workspace, members)
  const memberId = getAuthMember()?.member_id
  const canEdit =
    canManage ||
    !!team?.member_ids.some(
      (member) => member.member_id === memberId && member.role === "TEAM_LEAD"
    )
  const memberNames = new Map(
    members
      .filter((member) => member.status === "active")
      .map((member) => [member.member_id, member.name])
  )
  const finish = async (
    action: Promise<unknown>,
    message: string,
    close = false
  ) => {
    await action
    await router.invalidate()
    setStatus(message)
    if (close) setSelection(null)
  }

  return (
    <section className="flex flex-col gap-5" aria-labelledby="teams-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="teams-title" className="text-xl font-semibold tracking-tight">
          Teams
        </h2>
        {canManage ? (
          <Button type="button" onClick={() => setSelection({})}>
            <Plus data-icon="inline-start" aria-hidden="true" /> New team
          </Button>
        ) : null}
      </div>
      {status ? (
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      ) : null}
      {activeTeams.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {activeTeams.map((team) => (
            <li
              key={team.team_id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold break-words">
                  {team.name}
                </h3>
                {team.description ? <p className="text-sm text-muted-foreground break-words">{team.description}</p> : null}
                <p className="text-xs text-muted-foreground">
                  {team.member_ids.length}{" "}
                  {team.member_ids.length === 1 ? "member" : "members"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                aria-label={`View ${team.name}`}
                onClick={() => setSelection({ teamId: team.team_id })}
              >
                View team
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <NoData text="No active teams yet." />
      )}
      <Dialog
        open={selection !== null}
        onOpenChange={(open) => {
          if (!open) setSelection(null)
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-3rem)] overflow-auto">
          <DialogHeader>
            <DialogTitle className="break-words">
              {team?.name ?? "New team"}
            </DialogTitle>
            <DialogDescription>
              {team
                ? "View work, membership and team roles."
                : "Set up a team for project work."}
            </DialogDescription>
          </DialogHeader>
          {selection ? (
            <Tabs key={team?.team_id ?? "new"} defaultValue={team ? "work" : "members"}>
              {team ? <TabsList aria-label="Team views"><TabsTrigger value="work">Work</TabsTrigger><TabsTrigger value="members">Members</TabsTrigger></TabsList> : null}
              {team ? <TabsContent value="work"><TeamWork workspaceId={workspaceId} teamId={team.team_id} memberNames={memberNames} /></TabsContent> : null}
              <TabsContent value="members">
            <WorkspaceTeamSettings
              key={team?.team_id ?? "new"}
              team={team}
              memberNames={memberNames}
              canEdit={canEdit}
              canArchive={canManage}
              onSave={(name, description) =>
                team
                  ? finish(renameTeam(team.team_id, name, description), "Team saved.")
                  : finish(createTeam(workspaceId, name, description), "Team created.", true)
              }
              onAdd={(memberId, role) =>
                team
                  ? finish(
                      addTeamMember(team.team_id, memberId, role),
                      "Member role saved."
                    )
                  : Promise.resolve()
              }
              onRemove={(memberId) =>
                team
                  ? finish(
                      removeTeamMember(team.team_id, memberId),
                      "Member removed."
                    )
                  : Promise.resolve()
              }
              onArchive={() =>
                team
                  ? finish(archiveTeam(team.team_id), "Team archived.", true)
                  : Promise.resolve()
              }
            />
              </TabsContent>
            </Tabs>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}
