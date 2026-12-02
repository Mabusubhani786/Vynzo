import { useState } from "react"
import { Link } from "@tanstack/react-router"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { Member } from "@/features/workspace/api.ts"
import {
  archiveBoard,
  archiveProject,
  associateTeam,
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

export type SettingsDetail =
  | { type: "column"; columnId?: string }
  | { type: "project" }
  | { type: "board"; creating?: boolean }
  | { type: "teams" }

interface Props {
  detail: SettingsDetail
  workspaceId: string
  project: Project
  snapshot: BoardSnapshot
  columns: Column[]
  activeBoard?: ProjectBoardSummary
  workspaceTeams: Team[]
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
  closeDetail(): void
  onArchiveProject(): Promise<unknown>
}

export function ProjectSettingsDialog({
  detail,
  workspaceId,
  project,
  snapshot,
  columns,
  activeBoard,
  workspaceTeams,
  members,
  grants,
  roles,
  refresh,
  finish,
  switchBoard,
  closeDetail,
  onArchiveProject,
}: Props) {
  const projectId = project.project_id
  const selectedColumn =
    detail.type === "column"
      ? columns.find((column) => column.column_id === detail.columnId)
      : undefined
  const [teamBusy, setTeamBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const updateTeam = async (teamId: string) => {
    setActionError(null)
    setTeamBusy(true)
    try {
      await finish(associateTeam(projectId, teamId), "Team added.", false)
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : "Unable to add team"
      )
    } finally {
      setTeamBusy(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeDetail()
      }}
    >
      <DialogContent className="max-h-[calc(100dvh-3rem)] overflow-auto">
        {detail?.type === "column" ? (
          <>
            <DialogHeader>
              <DialogTitle>
                {selectedColumn ? "Column settings" : "Add column"}
              </DialogTitle>
              <DialogDescription>Change the board workflow.</DialogDescription>
            </DialogHeader>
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
            <DialogHeader>
              <DialogTitle>Project settings</DialogTitle>
              <DialogDescription>
                Manage this project’s information and visibility.
              </DialogDescription>
            </DialogHeader>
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
            <DialogHeader>
              <DialogTitle>
                {detail.creating ? "New board" : "Board settings"}
              </DialogTitle>
              <DialogDescription>
                {detail.creating
                  ? "Set up an additional board for this project."
                  : "Rename or archive this project board."}
              </DialogDescription>
            </DialogHeader>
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
            <DialogHeader>
              <DialogTitle>Project teams</DialogTitle>
              <DialogDescription>
                Teams provide ownership for the work on this board.
              </DialogDescription>
            </DialogHeader>
            {actionError ? (
              <Alert role="alert" variant="destructive">
                <AlertDescription>{actionError}</AlertDescription>
              </Alert>
            ) : null}
            <TeamList
              teams={workspaceTeams.filter((team) => team.status === "active")}
              associatedIds={project.team_ids}
              onAssociate={
                snapshot.can_manage
                  ? (teamId) => {
                      void updateTeam(teamId)
                    }
                  : undefined
              }
              onDetach={
                snapshot.can_manage
                  ? async (teamId) => {
                      await finish(
                        detachTeam(projectId, teamId),
                        "Team removed.",
                        false
                      )
                    }
                  : undefined
              }
              busy={teamBusy}
            />
            <Button
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  to="/workspaces/$workspaceId/teams"
                  params={{ workspaceId }}
                />
              }
            >
              Workspace teams
            </Button>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
