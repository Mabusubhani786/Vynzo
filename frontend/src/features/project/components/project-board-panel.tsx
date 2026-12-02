import { useState } from "react"
import { Plus } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { priorities } from "../api.ts"
import type { Column, ProjectBoardSummary, Task, Team } from "../api.ts"
import { BoardView } from "./board-view.tsx"

interface Props {
  boardId: string
  boards: ProjectBoardSummary[]
  columns: Column[]
  teams: Team[]
  tasks: Task[]
  memberNames: ReadonlyMap<string, string>
  status: string
  canWrite: boolean
  canManage: boolean
  canManageColumns: boolean
  isMoving: boolean
  notice: string | null
  actionError: string | null
  onSwitchBoard(id: string): void
  onBoardSettings(creating?: boolean): void
  onOpenTask(task: Task): void
  onAddTask(columnId: string): void
  onColumnSettings(columnId?: string): void
  onMove(task: Task, columnId: string, position: number): void
}

export function ProjectBoardPanel({
  boardId,
  boards,
  columns,
  teams,
  tasks,
  memberNames,
  status,
  canWrite,
  canManage,
  canManageColumns,
  isMoving,
  notice,
  actionError,
  onSwitchBoard,
  onBoardSettings,
  onOpenTask,
  onAddTask,
  onColumnSettings,
  onMove,
}: Props) {
  const [search, setSearch] = useState("")
  const [teamFilter, setTeamFilter] = useState("")
  const [columnFilter, setColumnFilter] = useState("")
  const [priorityFilter, setPriorityFilter] = useState("")
  const [assigneeFilter, setAssigneeFilter] = useState("")
  const [dueFilter, setDueFilter] = useState("")
  const query = search.trim().toLowerCase()
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
  const completed = new Set(
    columns.filter((column) => column.is_done).map((column) => column.column_id)
  )
  const visibleTasks = tasks.filter(
    (task) =>
      !task.parent_task_id &&
      (!query ||
        task.title.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query)) &&
      (!teamFilter || task.team_id === teamFilter) &&
      (!columnFilter || task.column_id === columnFilter) &&
      (!priorityFilter || task.priority === priorityFilter) &&
      (!assigneeFilter ||
        (assigneeFilter === "unassigned"
          ? !task.assignee_id
          : task.assignee_id === assigneeFilter)) &&
      (!dueFilter ||
        (dueFilter === "none"
          ? !task.due_date
          : !!task.due_date &&
            task.due_date.slice(0, 10) < today &&
            !completed.has(task.column_id)))
  )
  const activeBoard = boards.find((board) => board.board_id === boardId)
  const isFiltered = !!(
    query ||
    teamFilter ||
    columnFilter ||
    priorityFilter ||
    assigneeFilter ||
    dueFilter
  )

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect
          aria-label="Project board"
          value={boardId}
          onChange={(event) => onSwitchBoard(event.target.value)}
        >
          {boards.map((board) => (
            <NativeSelectOption key={board.board_id} value={board.board_id}>
              {board.name}
              {board.is_primary ? " (primary)" : ""}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {canManage ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onBoardSettings(true)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" /> New board
          </Button>
        ) : null}
        {canManage && activeBoard && !activeBoard.is_primary ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => onBoardSettings()}
          >
            Board settings
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          name="project-task-search"
          autoComplete="off"
          aria-label="Search project tasks"
          placeholder="Search tasks…"
          className="max-w-72 min-w-28 flex-1"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Filter
          label="Filter by status"
          value={columnFilter}
          onChange={setColumnFilter}
          options={[
            ["", "All statuses"],
            ...columns.map<[string, string]>((column) => [
              column.column_id,
              column.name,
            ]),
          ]}
        />
        <Filter
          label="Filter by team"
          value={teamFilter}
          onChange={setTeamFilter}
          options={[
            ["", "All teams"],
            ...teams.map<[string, string]>((team) => [team.team_id, team.name]),
          ]}
        />
        <Filter
          label="Filter by priority"
          value={priorityFilter}
          onChange={setPriorityFilter}
          options={[
            ["", "All priorities"],
            ...priorities.map<[string, string]>((priority) => [
              priority,
              priority[0].toUpperCase() + priority.slice(1),
            ]),
          ]}
        />
        <Filter
          label="Filter by assignee"
          value={assigneeFilter}
          onChange={setAssigneeFilter}
          options={[
            ["", "All assignees"],
            ["unassigned", "Unassigned"],
            ...memberNames,
          ]}
        />
        <Filter
          label="Filter by due date"
          value={dueFilter}
          onChange={setDueFilter}
          options={[
            ["", "All due dates"],
            ["overdue", "Overdue"],
            ["none", "No due date"],
          ]}
        />
        <div className="ml-auto flex items-center gap-2">
          <Badge
            variant={status === "Synced" ? "secondary" : "outline"}
            role="status"
          >
            {status}
          </Badge>
          {canManageColumns ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => onColumnSettings()}
            >
              <Plus data-icon="inline-start" aria-hidden="true" /> Add column
            </Button>
          ) : null}
        </div>
      </div>
      {notice ? (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      ) : null}
      {actionError ? (
        <Alert role="alert" variant="destructive">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}
      {isFiltered && !visibleTasks.length ? (
        <p role="status" className="text-sm text-muted-foreground">
          No tasks match these filters.
        </p>
      ) : null}
      <BoardView
        columns={columns}
        teams={teams}
        tasks={tasks}
        visibleTasks={visibleTasks}
        memberNames={memberNames}
        canWrite={canWrite}
        canManage={canManageColumns}
        isMoving={isMoving}
        onOpen={onOpenTask}
        onAdd={onAddTask}
        onColumn={(column) => onColumnSettings(column.column_id)}
        onMove={onMove}
      />
    </>
  )
}

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange(value: string): void
  options: Array<[string, string]>
}) {
  return (
    <NativeSelect
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {options.map(([id, text]) => (
        <NativeSelectOption key={id} value={id}>
          {text}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  )
}
