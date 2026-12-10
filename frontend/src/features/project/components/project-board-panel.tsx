import { useEffect, useId, useState, type ReactNode } from "react"
import { Plus, SlidersHorizontal } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { PageToolbar } from "@/components/page-toolbar"
import { NoData } from "@/components/no-data"
import { FormCombobox } from "@/components/form-combobox"
import { cn } from "@/lib/utils"
import { priorities } from "../api.ts"
import type { Column, ProjectBoardSummary, Task, Team } from "../api.ts"
import { BoardView } from "./board-view.tsx"

interface Props {
  actions: ReactNode
  onRefresh: () => Promise<unknown>
  boardId: string
  filterStorageKey: string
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

const emptyFilters = {
  search: "",
  team: "",
  column: "",
  priority: "",
  assignee: "",
  due: "",
}
type BoardFilters = typeof emptyFilters

function readFilters(key: string): BoardFilters {
  try {
    const stored = JSON.parse(
      sessionStorage.getItem(key) ?? "null"
    ) as Partial<BoardFilters> | null
    const filters = { ...emptyFilters }
    for (const field of Object.keys(filters) as (keyof BoardFilters)[]) {
      const value = stored?.[field]
      if (typeof value === "string") filters[field] = value
    }
    return filters
  } catch {
    return emptyFilters
  }
}

export function ProjectBoardPanel({
  actions,
  onRefresh,
  boardId,
  filterStorageKey,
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
  const [filters, setFilters] = useState(() => readFilters(filterStorageKey))
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterGroupId = useId()
  useEffect(() => {
    try {
      if (Object.values(filters).some(Boolean))
        sessionStorage.setItem(filterStorageKey, JSON.stringify(filters))
      else sessionStorage.removeItem(filterStorageKey)
    } catch {
      // Filters remain usable when browser storage is unavailable.
    }
  }, [filterStorageKey, filters])
  const update = (field: keyof BoardFilters) => (value: string) =>
    setFilters((previous) => ({ ...previous, [field]: value }))
  const { search } = filters
  const teamFilter = teams.some((team) => team.team_id === filters.team)
    ? filters.team
    : ""
  const columnFilter = columns.some(
    (column) => column.column_id === filters.column
  )
    ? filters.column
    : ""
  const priorityFilter =
    priorities.find((priority) => priority === filters.priority) ?? ""
  const assigneeFilter =
    filters.assignee === "unassigned" || memberNames.has(filters.assignee)
      ? filters.assignee
      : ""
  const dueFilter =
    filters.due === "overdue" || filters.due === "none" ? filters.due : ""
  const query = search.trim().toLowerCase()
  const today = new Date().toISOString().slice(0, 10)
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
  const activeFilterCount = [
    teamFilter,
    columnFilter,
    priorityFilter,
    assigneeFilter,
    dueFilter,
  ].filter(Boolean).length
  const isFiltered = !!query || activeFilterCount > 0
  const syncing = status === "Connecting" || status === "Reconnecting"

  return (
    <>
      <PageToolbar
        search={{
          label: "Search project tasks",
          placeholder: "Search…",
          value: search,
          onChange: update("search"),
        }}
        reset={{
          label: "Clear filters",
          disabled: !isFiltered,
          onClick: () => setFilters(emptyFilters),
        }}
        onRefresh={onRefresh}
        action={actions}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b pb-2">
        <FormCombobox
          className="max-w-full max-sm:flex-1 max-sm:basis-32 sm:max-w-64 pointer-coarse:min-h-11"
          aria-label="Project board"
          value={boardId}
          onValueChange={(nextValue) => onSwitchBoard(nextValue)}
          options={[
            ...boards.map((board) => ({
              value: board.board_id,
              label: board.name + (board.is_primary ? " (primary)" : ""),
            })),
          ]}
        />
        {canManage ? (
          <Button
            type="button"
            variant="ghost"
            className="pointer-coarse:min-h-11"
            onClick={() => onBoardSettings(true)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" /> New board
          </Button>
        ) : null}
        {canManage && activeBoard && !activeBoard.is_primary ? (
          <Button
            type="button"
            variant="ghost"
            className="pointer-coarse:min-h-11"
            onClick={() => onBoardSettings()}
          >
            Board settings
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5 sm:gap-x-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="lg:hidden pointer-coarse:min-h-11"
          aria-expanded={filtersOpen}
          aria-controls={filterGroupId}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal data-icon="inline-start" aria-hidden="true" />
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </Button>
        <div
          id={filterGroupId}
          role="group"
          aria-label="Board filters"
          className={cn(
            "w-full grid-cols-2 gap-2 py-1 lg:flex lg:w-auto lg:flex-wrap lg:py-0",
            filtersOpen ? "grid" : "hidden"
          )}
        >
          <Filter
            label="Filter by status"
            value={columnFilter}
            onChange={update("column")}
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
            onChange={update("team")}
            options={[
              ["", "All teams"],
              ...teams.map<[string, string]>((team) => [
                team.team_id,
                team.name,
              ]),
            ]}
          />
          <Filter
            label="Filter by priority"
            value={priorityFilter}
            onChange={update("priority")}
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
            onChange={update("assignee")}
            options={[
              ["", "All assignees"],
              ["unassigned", "Unassigned"],
              ...memberNames,
            ]}
          />
          <Filter
            label="Filter by due date"
            value={dueFilter}
            onChange={update("due")}
            options={[
              ["", "All due dates"],
              ["overdue", "Overdue"],
              ["none", "No due date"],
            ]}
          />
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Badge
            variant={status === "Synced" ? "secondary" : "outline"}
            className="gap-1.5"
            role="status"
            aria-label={syncing ? status : undefined}
            title={syncing ? status : undefined}
          >
            {syncing ? (
              <Spinner className="size-3" aria-hidden="true" />
            ) : (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-1.5 shrink-0 rounded-full",
                    status === "Synced" ? "bg-success" : "bg-muted-foreground"
                  )}
                />
                {status}
              </>
            )}
          </Badge>
          {canManageColumns ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="max-sm:px-1.5 pointer-coarse:min-h-11"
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
        <NoData fill text="No tasks match these filters." />
      ) : columns.length === 0 ? (
        <NoData fill text="No columns on this board yet." />
      ) : (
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
      )}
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
    <FormCombobox
      className={cn(
        "w-full lg:w-auto lg:max-w-44 pointer-coarse:min-h-11",
        value && "border-primary"
      )}
      aria-label={label}
      value={value}
      onValueChange={(nextValue) => onChange(nextValue)}
      options={[...options.map(([id, text]) => ({ value: id, label: text }))]}
    />
  )
}
