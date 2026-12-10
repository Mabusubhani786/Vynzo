import { RecordDialog } from "@/components/record-dialog"
import type { Member } from "@/features/workspace/api.ts"
import {
  archiveBoard,
  archiveProject,
  createBoard,
  createColumn,
  deleteColumn,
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
} from "../api.ts"
import { ColumnSettings } from "./column-settings.tsx"
import { ConfirmAction } from "./confirm-action.tsx"
import { ProjectBoardSettings } from "./project-board-settings.tsx"
import { ProjectForm } from "./project-create-form.tsx"
import { ProjectGrants } from "./project-grants.tsx"
import { ProjectRoleSettings } from "./project-role-settings.tsx"

export type SettingsDetail =
  | { type: "column"; columnId?: string }
  | { type: "project" }
  | { type: "board"; creating?: boolean }

interface Props {
  detail: SettingsDetail
  project: Project
  snapshot: BoardSnapshot
  columns: Column[]
  activeBoard?: ProjectBoardSummary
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
  project,
  snapshot,
  columns,
  activeBoard,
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
              ownerId={project.owner_member_id}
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
        ) : null}
      </div>
    </RecordDialog>
  )
}
