import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty"
import { useLayoutEffect, useRef, useState } from "react"
import type { DragEvent, KeyboardEvent } from "react"
import { Ellipsis, GripVertical, Plus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Column, Task, Team } from "../api.ts"
import { positionBeforeTask, tasksInColumn } from "../board-order.ts"

interface Props {
  columns: Column[]
  teams: Team[]
  tasks: Task[]
  visibleTasks: Task[]
  memberNames: ReadonlyMap<string, string>
  canWrite: boolean
  canManage: boolean
  isMoving: boolean
  onOpen(task: Task): void
  onAdd(columnId: string): void
  onColumn(column: Column): void
  onMove(task: Task, columnId: string, position: number): void
}

export function BoardView({
  columns,
  teams,
  tasks,
  visibleTasks,
  memberNames,
  canWrite,
  canManage,
  isMoving,
  onOpen,
  onAdd,
  onColumn,
  onMove,
}: Props) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<string | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const keyboardMove = useRef<string | null>(null)
  const allowDrag =
    canWrite &&
    !isMoving &&
    visibleTasks.length === tasks.filter((task) => !task.parent_task_id).length
  const teamNames = new Map(teams.map((team) => [team.team_id, team.name]))

  useLayoutEffect(() => {
    const taskId = keyboardMove.current
    if (!taskId) return
    const restoreFocus = () => {
      if (document.activeElement !== document.body) return
      boardRef.current?.querySelector<HTMLButtonElement>(
        `[data-task-card="${CSS.escape(taskId)}"]`
      )?.focus()
    }
    restoreFocus()
    const frame = requestAnimationFrame(() => {
      restoreFocus()
      if (!isMoving) keyboardMove.current = null
    })
    return () => cancelAnimationFrame(frame)
  }, [isMoving, visibleTasks])

  const finishDrag = () => {
    setDragging(null)
    setDropTarget(null)
  }

  const allowDrop = (event: DragEvent, target: string) => {
    if (!allowDrag || !dragging) return
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
    setDropTarget(target)
  }

  const drop = (event: DragEvent, columnId: string, before?: Task) => {
    const task = tasks.find((item) => item.task_id === dragging)
    if (!task || !allowDrag) return
    event.preventDefault()
    event.stopPropagation()
    finishDrag()
    if (task.task_id === before?.task_id) return
    const position = before
      ? positionBeforeTask(tasks, task, before)
      : tasksInColumn(tasks, columnId).filter(
          (item) => item.task_id !== task.task_id
        ).length
    if (position >= 0) onMove(task, columnId, position)
  }

  const moveByKeyboard = (event: KeyboardEvent, task: Task) => {
    if (!allowDrag) return
    const columnIndex = columns.findIndex(
      (column) => column.column_id === task.column_id
    )
    const ordered = tasksInColumn(tasks, task.column_id)
    const position = ordered.findIndex((item) => item.task_id === task.task_id)
    const move = (targetColumn: string, targetPosition: number) => {
      event.preventDefault()
      keyboardMove.current = task.task_id
      onMove(task, targetColumn, targetPosition)
    }
    if (event.key === "ArrowRight" && columnIndex < columns.length - 1) {
      const target = columns[columnIndex + 1]
      move(target.column_id, tasksInColumn(tasks, target.column_id).length)
    } else if (event.key === "ArrowLeft" && columnIndex > 0) {
      const target = columns[columnIndex - 1]
      move(target.column_id, tasksInColumn(tasks, target.column_id).length)
    } else if (event.key === "ArrowUp" && position > 0) {
      move(task.column_id, position - 1)
    } else if (event.key === "ArrowDown" && position < ordered.length - 1) {
      move(task.column_id, position + 1)
    }
  }

  return (
    <div
      ref={boardRef}
      role="region"
      aria-label="Project board"
      tabIndex={0}
      className="flex min-w-0 snap-x snap-proximity items-stretch gap-3 overflow-x-auto pb-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
    >
      {columns.map((column) => {
        const columnTasks = tasksInColumn(visibleTasks, column.column_id)
        return (
          <section
            key={column.column_id}
            aria-labelledby={`column-${column.column_id}`}
            onDragOver={(event) => allowDrop(event, column.column_id)}
            onDrop={(event) => drop(event, column.column_id)}
            className={cn(
              "flex min-h-80 w-[min(19rem,82vw)] shrink-0 snap-start flex-col gap-3 rounded-xl border bg-muted/65 p-3 xl:min-w-56 xl:flex-1",
              dropTarget === column.column_id &&
                "border-primary ring-1 ring-primary ring-inset"
            )}
          >
            <header className="flex min-w-0 items-center gap-2">
              <h3
                id={`column-${column.column_id}`}
                className="min-w-0 flex-1 text-sm font-semibold break-words"
              >
                {column.name}
              </h3>
              <Badge
                title={`${columnTasks.length} tasks`}
                variant="secondary"
                className="tabular-nums"
              >
                {columnTasks.length}
              </Badge>
              {canWrite ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="pointer-coarse:size-11"
                  aria-label={`Add task to ${column.name}`}
                  onClick={() => onAdd(column.column_id)}
                >
                  <Plus aria-hidden="true" />
                </Button>
              ) : null}
              {canManage ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="pointer-coarse:size-11"
                  aria-label={`Manage ${column.name} column`}
                  onClick={() => onColumn(column)}
                >
                  <Ellipsis aria-hidden="true" />
                </Button>
              ) : null}
            </header>
            {columnTasks.length === 0 ? (
              <Empty className="p-3">
                <EmptyHeader><EmptyDescription>No tasks</EmptyDescription></EmptyHeader>
              </Empty>
            ) : (
              <ul className="flex flex-col gap-2.5">
                {columnTasks.map((task) => (
                  <li
                    key={task.task_id}
                    onDragOver={(event) => {
                      event.stopPropagation()
                      allowDrop(event, task.task_id)
                    }}
                    onDrop={(event) => drop(event, column.column_id, task)}
                    className={cn(
                      "flex items-start gap-1 rounded-lg border bg-card px-2 py-2.5 text-card-foreground",
                      dropTarget === task.task_id &&
                        dragging !== task.task_id &&
                        "border-primary ring-1 ring-primary",
                      dragging === task.task_id && "opacity-60"
                    )}
                  >
                    {allowDrag ? (
                      <span
                        draggable
                        aria-hidden="true"
                        title="Drag task"
                        className="flex size-7 shrink-0 cursor-grab items-center justify-center text-muted-foreground active:cursor-grabbing"
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", task.task_id)
                          event.dataTransfer.effectAllowed = "move"
                          setDragging(task.task_id)
                        }}
                        onDragEnd={finishDrag}
                      >
                        <GripVertical className="size-4" />
                      </span>
                    ) : null}
                    <button
                      type="button"
                      data-task-card={task.task_id}
                      onClick={() => onOpen(task)}
                      onKeyDown={(event) => moveByKeyboard(event, task)}
                      aria-keyshortcuts={allowDrag ? "ArrowLeft ArrowRight ArrowUp ArrowDown" : undefined}
                      className="grid min-w-0 flex-1 gap-2 rounded-md p-1 text-left hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="min-w-0 text-sm font-medium break-words">
                        {task.title}
                      </span>
                      {task.description ? (
                        <span className="line-clamp-2 text-xs break-words text-muted-foreground">
                          {task.description}
                        </span>
                      ) : null}
                      <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <Badge variant="secondary" className="max-w-full">
                          <span className="truncate">
                            {teamNames.get(task.team_id) ?? "Archived team"}
                          </span>
                        </Badge>
                        <Badge
                          variant={
                            task.priority === "critical"
                              ? "destructive"
                              : "outline"
                          }
                          className="capitalize"
                        >
                          {task.priority}
                        </Badge>
                        {task.labels?.map((label) => (
                          <Badge key={label} variant="outline" className="max-w-full truncate">
                            {label}
                          </Badge>
                        ))}
                      </span>
                      {task.assignee_id || task.due_date ? (
                        <span className="flex flex-wrap justify-between gap-1 text-xs text-muted-foreground">
                          {task.assignee_id ? (
                            <span className="min-w-0 break-all">
                              {memberNames.get(task.assignee_id) ??
                                "Assigned member"}
                            </span>
                          ) : null}
                          {task.due_date ? (
                            <time dateTime={task.due_date.slice(0, 10)}>
                              {task.due_date.slice(0, 10)}
                            </time>
                          ) : null}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )
      })}
    </div>
  )
}
