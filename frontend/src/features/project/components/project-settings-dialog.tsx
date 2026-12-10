import { useState } from "react"
import { getAuthMember } from "@/lib/auth.ts"
import { Button } from "@/components/ui/button"
import { RecordDialog } from "@/components/record-dialog"
import type { Member } from "@/features/workspace/api.ts"
import {
  archiveBoard,
  archiveProject,
  addTeamMember,
  createProjectTeam,
  removeTeamMember,
  renameTeam,
  createBoard,
  createColumn,
  deleteColumn,
  detachTeam,
  renameBoard,
  reorderColumn,
  updateColumn,
  updateProject,
} from "../api.ts"
import type {
  BoardSnapshot,
  Column,
  Project,
  ProjectBoardSummary,
  ProjectGrant,
  ProjectRole,
  Team,
} from "../api.ts"
import { ColumnSettings } from "./column-settings.tsx"
import { ConfirmAction } from "./confirm-action.tsx"
import { ProjectBoardSettings } from "./project-board-settings.tsx"
import { ProjectForm } from "./project-create-form.tsx"
import { ProjectGrants } from "./project-grants.tsx"
import { ProjectRoleSettings } from "./project-role-settings.tsx"
import { TeamList } from "./team-list.tsx"
import { WorkspaceTeamSettings } from "./workspace-team-settings.tsx"

export type SettingsDetail =
  | { type: "column"; columnId?: string }
  | { type: "project" }
  | { type: "board"; creating?: boolean }
  | { type: "teams" }

interface Props {
  detail: SettingsDetail
  project: Project
  snapshot: BoardSnapshot
  columns: Column[]
  activeBoard?: ProjectBoardSummary
  projectTeams: Team[]
  members: Member[]
  grants: ProjectGrant[]
  roles: ProjectRole[]
  refresh(): Promise<unknown>
  finish(
    action: Promise<unknown>,
    message: string,
    close?: boolean
  ): Promise<unknown>
  switchBoard(id?: string): Promise<unknown>
  onCreateTeamTask(teamId: string): void
  closeDetail(): void
  onArchiveProject(): Promise<unknown>
}

export function ProjectSettingsDialog({
  detail,
  project,
  snapshot,
  columns,
  activeBoard,
  projectTeams,
  members,
  grants,
  roles,
  refresh,
  finish,
  switchBoard,
  onCreateTeamTask,
  closeDetail,
  onArchiveProject,
}: Props) {
  const projectId = project.project_id
  const selectedColumn =
    detail.type === "column"
      ? columns.find((column) => column.column_id === detail.columnId)
      : undefined
  const [selection, setSelection] = useState<string | "new" | null>(null)
  const team = projectTeams.find(({ team_id }) => team_id === selection)
  const memberId = getAuthMember()?.member_id
  const canEditTeam = snapshot.can_manage || Boolean(team?.member_ids.some(
    (member) => member.member_id === memberId && member.role === "TEAM_LEAD"
  ))
  const grantIds = new Set(grants
    .map((grant) => grant.member_id))
  const memberNames = new Map(members.filter((member) => member.status === "active" &&
    (project.visibility !== "private" || !snapshot.can_manage || member.role_code === "OWNER" ||
      member.role_code === "ADMIN" || member.member_id === project.owner_member_id || grantIds.has(member.member_id)))
    .map((member) => [member.member_id, member.name]))

  const content = {
    column: {
      title: selectedColumn ? "Column settings" : "Add column",
      description: "Change the board workflow.",
    },
    project: {
      title: "Project settings",
      description: "Manage this project’s information and visibility.",
    },
    board: {
      title:
        detail.type === "board" && detail.creating
          ? "New board"
          : "Board settings",
      description:
        detail.type === "board" && detail.creating
          ? "Set up an additional board for this project."
          : "Rename or archive this project board.",
    },
    teams: {
      title: "Project teams",
      description: "Teams provide ownership for the work on this board.",
    },
  }[detail.type]

  return (
    <RecordDialog
      open
      onOpenChange={(open) => {
        if (!open) closeDetail()
      }}
      {...content}
    >
      <div className="flex flex-col gap-4">
        {detail?.type === "column" ? (
          <>
            <ColumnSettings
              key={detail.columnId ?? "new"}
              column={selectedColumn}
              index={selectedColumn ? columns.indexOf(selectedColumn) : -1}
              count={columns.length}
              taskCount={
                snapshot.tasks.filter(
                  (task) => task.column_id === selectedColumn?.column_id
                ).length
              }
              onSave={(name, done) =>
                finish(
                  selectedColumn
                    ? updateColumn(selectedColumn.column_id, name, done)
                    : createColumn(
                        projectId,
                        name,
                        done,
                        snapshot.board.board_id
                      ),
                  "Column saved."
                )
              }
              onReorder={(position) =>
                finish(
                  reorderColumn(selectedColumn!.column_id, position),
                  "Column moved.",
                  false
                )
              }
              onDelete={() =>
                finish(
                  deleteColumn(selectedColumn!.column_id),
                  "Column deleted."
                )
              }
            />
          </>
        ) : detail?.type === "project" ? (
          <>
            <ProjectForm
              project={project}
              onSave={(input) =>
                finish(updateProject(projectId, input), "Project updated.")
              }
            />
            <ProjectGrants
              projectId={projectId}
              grants={grants}
              members={members}
              roles={roles}
              onChange={refresh}
            />
            <ProjectRoleSettings
              projectId={projectId}
              roles={roles}
              onChange={refresh}
            />
            <div className="border-t pt-4">
              <ConfirmAction
                label="Archive project"
                detail="Archive the project and remove it from the active workspace."
                onConfirm={async () => {
                  await archiveProject(projectId)
                  closeDetail()
                  await onArchiveProject()
                }}
              />
            </div>
          </>
        ) : detail?.type === "board" ? (
          <>
            <ProjectBoardSettings
              board={detail.creating ? undefined : activeBoard}
              onSave={async (name) => {
                if (!detail.creating && activeBoard) {
                  await finish(
                    renameBoard(projectId, activeBoard.board_id, name),
                    "Board updated."
                  )
                  return
                }
                const board = await createBoard(projectId, name)
                closeDetail()
                await switchBoard(board.board_id)
              }}
              onArchive={
                detail.creating || !activeBoard
                  ? undefined
                  : async () => {
                      await archiveBoard(projectId, activeBoard.board_id)
                      closeDetail()
                      await switchBoard()
                    }
              }
            />
          </>
        ) : detail?.type === "teams" ? (
          <>
            {selection ? (
              <>
                <Button size="sm" variant="outline" className="self-start" onClick={() => setSelection(null)}>
                  Back to teams
                </Button>
                {team && snapshot.can_write && snapshot.teams.some(({ team_id }) => team_id === team.team_id) && (
                  <Button size="sm" className="self-start" onClick={() => onCreateTeamTask(team.team_id)}>New team task</Button>
                )}
                <WorkspaceTeamSettings
                  key={selection}
                  team={team}
                  memberNames={memberNames}
                  canEdit={canEditTeam}
                  canArchive={false}
                  onSave={async (name, description) => {
                    if (team) {
                      await finish(renameTeam(team.team_id, name, description), "Team updated.", false)
                    } else {
                      const created = await createProjectTeam(projectId, name, description)
                      await finish(Promise.resolve(created), "Team created.", false)
                      setSelection(created.team_id)
                    }
                  }}
                  onAdd={async (id, role) => {
                    if (team) await finish(addTeamMember(team.team_id, id, role), "Team member saved.", false)
                  }}
                  onRemove={async (id) => {
                    if (team) await finish(removeTeamMember(team.team_id, id), "Team member removed.", false)
                  }}
                />
              </>
            ) : (
              <>
                {snapshot.can_manage && <Button size="sm" className="self-start" onClick={() => setSelection("new")}>New team</Button>}
                <TeamList
                  teams={projectTeams}
                  associatedIds={project.team_ids}
                  onOpen={(id) => setSelection(id)}
                  onDetach={snapshot.can_manage
                    ? async (id) => { await finish(detachTeam(projectId, id), "Team removed.", false) }
                    : undefined}
                />
              </>
            )}
          </>
        ) : null}
      </div>
    </RecordDialog>
  )
}
