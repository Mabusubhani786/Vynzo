import { useState } from "react"
import { createFileRoute, useRouter } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { NoData } from "@/components/no-data.tsx"
import { Button } from "@/components/ui/button"
import { RecordDialog } from "@/components/record-dialog"
import { PageToolbar } from "@/components/page-toolbar"
import { matchesSearch } from "@/lib/utils"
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
  const [query, setQuery] = useState("")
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

  const visible = activeTeams.filter((team) => matchesSearch(query, team.name, team.description))

  return (
    <section className="flex flex-1 flex-col gap-5" aria-labelledby="teams-title">
      <PageToolbar
        search={{ label: "Search teams", value: query, onChange: setQuery }} id="teams-title" title="Teams" action={canManage ? (
          <Button type="button" aria-label="New team" title="New team" onClick={() => setSelection({})}>
            <Plus data-icon="inline-start" aria-hidden="true" /> <span className="hidden sm:inline">New team</span>
          </Button>
        ) : null} />
      {status ? (
        <p role="status" className="text-sm text-muted-foreground">
          {status}
        </p>
      ) : null}

      {visible.length ? (
        <ul className="divide-y rounded-xl border bg-card">
          {visible.map((team) => (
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
        <NoData fill text={activeTeams.length ? "No teams match your search." : "No active teams yet."} />
      )}
      <RecordDialog
        open={selection !== null}
        onOpenChange={(open) => { if (!open) setSelection(null) }}
        title={team?.name ?? "New team"}
        description={team ? "View work, membership and team roles." : "Set up a team for project work."}
      >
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
      </RecordDialog>
    </section>
  )
}
