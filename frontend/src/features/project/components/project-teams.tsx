import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight, Users } from "lucide-react"
import { NoData } from "@/components/no-data"
import { RecordDialog } from "@/components/record-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { Member } from "@/features/workspace/api.ts"
import { getAuthMember } from "@/lib/auth.ts"
import { addTeamMember, createProjectTeam, detachTeam, removeTeamMember, renameTeam } from "../api.ts"
import type { BoardSnapshot, Project, ProjectGrant, Team } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"
import { ProjectTeamInvitations } from "./project-team-invitations.tsx"
import { TeamWork } from "./team-work.tsx"
import { WorkspaceTeamSettings } from "./workspace-team-settings.tsx"

const projectRoute = "/workspaces/$workspaceId/projects/$projectId"

export function ProjectTeams({ project, teams, members, grants, selectedId, snapshot, revision, refresh, onOpen, onTask }: {
  project: Project
  teams: Team[]
  members: Member[]
  grants: ProjectGrant[]
  selectedId?: string | undefined
  snapshot: BoardSnapshot
  revision: number
  refresh(): Promise<unknown>
  onOpen(teamId?: string): Promise<unknown>
  onTask(teamId: string): void
}) {
  const [creating, setCreating] = useState(false)
  const projectId = project.project_id
  const workspaceId = project.workspace_id
  const params = { workspaceId, projectId }
  const actor = getAuthMember()
  const names = new Map(members.filter((member) => member.status === "active").map((member) => [member.member_id, member.name]))
  const team = teams.find(({ team_id }) => team_id === selectedId)
  const leadNames = (item: Team) => item.member_ids.filter(({ role }) => role === "TEAM_LEAD")
    .map(({ member_id }) => names.get(member_id) ?? "Former member").join(", ")
  const managers = new Map([[project.owner_member_id, names.get(project.owner_member_id) ?? "Project owner"]])
  for (const grant of grants) {
    if (grant.role_code === "PROJECT_MANAGER") managers.set(grant.member_id, grant.member_name)
  }

  if (selectedId) {
    if (!team) return (
      <div className="grid gap-3">
        <Link to={projectRoute} params={params} search={{ view: "teams" }} className="vynzo-link w-fit text-sm">Back to teams</Link>
        <NoData text="This team is unavailable." />
      </div>
    )

    const canEdit = snapshot.can_manage || team.member_ids.some(({ member_id, role }) => member_id === actor?.member_id && role === "TEAM_LEAD")
    const canViewWork = snapshot.teams.some(({ team_id }) => team_id === team.team_id)
    const teamNames = new Map(team.member_ids.flatMap(({ member_id }) =>
      names.has(member_id) ? [[member_id, names.get(member_id)!]] : []
    ))
    const candidates = new Map([...names].filter(([memberId]) =>
      !team.member_ids.some((member) => member.member_id === memberId)
    ))

    return (
      <section key={team.team_id} aria-labelledby="project-team-heading" className="grid min-w-0 gap-4">
        <Link to={projectRoute} params={params} search={{ view: "teams" }} className="vynzo-link w-fit text-sm">Back to teams</Link>
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 id="project-team-heading" className="text-xl font-semibold wrap-anywhere">{team.name}</h2>
            <p className="text-sm wrap-anywhere text-muted-foreground">Team lead · {leadNames(team) || "Unassigned"}</p>
          </div>
          {canViewWork && snapshot.can_write && (
            <Button size="sm" onClick={() => onTask(team.team_id)}>New team task</Button>
          )}
        </header>
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Card size="sm">
            <CardHeader><CardTitle><h3>Team tasks</h3></CardTitle></CardHeader>
            <CardContent>
              {canViewWork ? (
                <TeamWork workspaceId={workspaceId} projectId={projectId} teamId={team.team_id} memberNames={teamNames} revision={revision} />
              ) : <p className="text-sm text-muted-foreground">Team members can view and work on these tasks.</p>}
            </CardContent>
          </Card>
          <Card size="sm">
            <CardHeader><CardTitle><h3>Team settings</h3></CardTitle></CardHeader>
            <CardContent className="grid gap-4">
              {canEdit && (
                <ProjectTeamInvitations projectId={projectId} teamId={team.team_id} candidates={candidates} revision={revision} />
              )}
              <WorkspaceTeamSettings
                team={team}
                memberNames={teamNames}
                rosterOnly
                canEdit={canEdit}
                canArchive={false}
                onSave={async (name, description) => { await renameTeam(team.team_id, name, description); await refresh() }}
                onAdd={async (id, role) => { await addTeamMember(team.team_id, id, role); await refresh() }}
                onRemove={async (id) => { await removeTeamMember(team.team_id, id); await refresh() }}
              />
              {snapshot.can_manage && (
                <ConfirmAction label="Remove team" detail="Reassign its tasks before removal. A project needs at least one active team."
                  disabled={project.team_ids.length < 2} onConfirm={async () => {
                    await detachTeam(projectId, team.team_id)
                    await refresh()
                    await onOpen()
                  }} />
              )}
            </CardContent>
          </Card>
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="project-teams-heading" className="grid gap-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 id="project-teams-heading" className="text-xl font-semibold">Project teams</h2>
          <p className="text-sm wrap-anywhere text-muted-foreground">Project manager · {[...managers.values()].join(", ")}</p>
        </div>
        {snapshot.can_manage && <Button size="sm" onClick={() => setCreating(true)}>New team</Button>}
      </header>
      {teams.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {teams.map((item) => (
            <li key={item.team_id} className="min-w-0">
              <Link to={projectRoute} params={params} search={{ view: "teams", team: item.team_id }}
                className="group block h-full rounded-xl">
                <Card size="sm" className="h-full group-hover:ring-ring">
                  <CardHeader>
                    <Users className="mb-2 size-4 text-muted-foreground" aria-hidden="true" />
                    <CardAction><ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" /></CardAction>
                    <CardTitle className="wrap-anywhere">{item.name}</CardTitle>
                    {item.description && <CardDescription className="line-clamp-2 wrap-anywhere">{item.description}</CardDescription>}
                  </CardHeader>
                  <CardContent className="grid gap-1 text-xs text-muted-foreground">
                    <p className="wrap-anywhere">Team lead · {leadNames(item) || "Unassigned"}</p>
                    <p>{item.member_ids.length} {item.member_ids.length === 1 ? "member" : "members"}</p>
                  </CardContent>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      ) : <NoData text="No project teams available." />}
      {creating && (
        <RecordDialog open onOpenChange={setCreating} title="New project team"
          description={`Team lead · ${actor?.name ?? "You"}`}>
          <WorkspaceTeamSettings memberNames={names} canEdit canArchive={false}
            onSave={async (name, description) => {
              const created = await createProjectTeam(projectId, name, description)
              setCreating(false)
              await refresh()
              await onOpen(created.team_id)
            }} />
        </RecordDialog>
      )}
    </section>
  )
}
