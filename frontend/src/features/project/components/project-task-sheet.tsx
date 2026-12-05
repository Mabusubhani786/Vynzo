import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { TaskDiscussion } from "@/features/collaboration/task-discussion.tsx"
import { TaskDetailsProductivity } from "@/features/productivity/productivity-panel.tsx"
import { createTask, deleteTask, updateTask } from "../api.ts"
import type { BoardSnapshot, Column, Task } from "../api.ts"
import { TaskForm } from "./task-create-form.tsx"

export type TaskDetail =
  { type: "task"; task: Task } | { type: "new-task"; columnId?: string }

interface Props {
  detail: TaskDetail
  projectId: string
  revision: number
  snapshot: BoardSnapshot
  columns: Column[]
  tasks: Task[]
  memberNames: ReadonlyMap<string, string>
  canDeleteTasks: boolean
  finish(action: Promise<unknown>, message: string): Promise<unknown>
  closeDetail(): void
  refresh(): Promise<unknown>
  reloadTask(id: string): Promise<unknown>
  move(
    task: Task,
    columnId: string,
    position: number,
    fromSheet?: boolean
  ): Promise<unknown>
  openTask(id: string): void
}

export function ProjectTaskSheet({
  detail,
  projectId,
  revision,
  snapshot,
  columns,
  tasks,
  memberNames,
  canDeleteTasks,
  finish,
  closeDetail,
  refresh,
  reloadTask,
  move,
  openTask,
}: Props) {
  const [formRevision, setFormRevision] = useState(0)
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) closeDetail()
      }}
    >
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader className="pr-12">
          <SheetTitle>
            {detail?.type === "task" ? "Task details" : "New task"}
          </SheetTitle>
          <SheetDescription>
            {detail?.type === "task"
              ? "View the task, update its details, or move it on the board."
              : "Add work to a project column and give it a team."}
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          {detail?.type === "task" ? (
            <TaskForm
              key={`${detail.task.task_id}:${formRevision}`}
              task={detail.task}
              columns={columns}
              teams={snapshot.teams}
              tasks={tasks}
              memberNames={memberNames}
              readOnly={!snapshot.can_write}
              onReload={async () => {
                await refresh()
                await reloadTask(detail.task.task_id)
                setFormRevision((revision) => revision + 1)
              }}
              onSave={({ column_id, ...input }) => {
                void column_id
                return finish(
                  updateTask(detail.task.task_id, {
                    ...input,
                    expected_version: detail.task.version,
                  }),
                  "Task updated."
                )
              }}
              onDelete={
                canDeleteTasks
                  ? () =>
                      finish(deleteTask(detail.task.task_id), "Task deleted.")
                  : undefined
              }
              onMove={
                snapshot.can_write
                  ? (columnId, position) =>
                      move(detail.task, columnId, position, true)
                  : undefined
              }
            >
              <TaskDetailsProductivity
                projectId={projectId}
                taskId={detail.task.task_id}
                tasks={snapshot.tasks}
                columns={columns}
                teams={snapshot.teams}
                canWrite={snapshot.can_write}
                onChange={refresh}
                onOpenTask={openTask}
              />
              <TaskDiscussion
                key={detail.task.task_id}
                taskId={detail.task.task_id}
                projectId={projectId}
                revision={revision}
                canWrite={snapshot.can_write}
              />
            </TaskForm>
          ) : detail?.type === "new-task" ? (
            <TaskForm
              columns={columns}
              teams={snapshot.teams}
              tasks={tasks}
              memberNames={memberNames}
              defaultColumn={detail.columnId}
              onReload={refresh}
              onSave={(input) =>
                finish(createTask(projectId, input), "Task created.")
              }
            />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
