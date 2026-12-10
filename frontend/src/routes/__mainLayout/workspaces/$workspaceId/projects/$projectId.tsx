import { PageToolbar } from "@/components/page-toolbar"
import {
  createFileRoute,
  Link,
  notFound,
  useNavigate,
  useRouter,
} from "@tanstack/react-router"
import { useCallback, useState } from "react"
import { Plus, Settings2, Users as Members } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Skeleton } from "@/components/ui/skeleton"
import { ProjectOverview } from "@/features/project/components/project-overview.tsx"
import { ProjectBoardPanel } from "@/features/project/components/project-board-panel.tsx"
import { ProjectIntegrations } from "@/features/integrations/project-integrations.tsx"
import { ProjectActivity } from "@/features/collaboration/project-activity.tsx"
import { ProductivityPanel } from "@/features/productivity/productivity-panel.tsx"
import { ProjectTeams } from "@/features/project/components/project-teams.tsx"
import { ProjectTaskSheet } from "@/features/project/components/project-task-sheet.tsx"
import type { TaskDetail } from "@/features/project/components/project-task-sheet.tsx"
import { ProjectSettingsDialog } from "@/features/project/components/project-settings-dialog.tsx"
import type { SettingsDetail } from "@/features/project/components/project-settings-dialog.tsx"
import {
  getBoard,
  getProject,
  getTask,
  listBoards,
  listProjectGrants,
  listProjectRoles,
  listProjectTeams,
  moveTask,
} from "@/features/project/api.ts"
import type { Task } from "@/features/project/api.ts"
import { listMembers } from "@/features/workspace/api.ts"
import { previewTaskMove } from "@/features/project/board-order.ts"
import { useBoardConnection } from "@/features/project/use-board-connection.ts"
import { ApiError } from "@/lib/api.ts"
import { getAuthMember } from "@/lib/auth.ts"
import { workspaceRouteApi } from "../route.tsx"

const projectViews = ["board", "overview", "teams", "activity", "productivity", "integrations"] as const
type ProjectView = (typeof projectViews)[number]

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/projects/$projectId"
)({
  validateSearch: (search): { board?: string; task?: string; team?: string; view?: ProjectView } => ({
    ...(projectViews.includes(search.view as ProjectView) ? { view: search.view as ProjectView } : {}),
    ...(typeof search.board === "string" ? { board: search.board } : {}),
    ...(typeof search.task === "string" ? { task: search.task } : {}),
    ...(typeof search.team === "string" ? { team: search.team } : {}),
  }),
  loaderDeps: ({ search }) => ({ board: search.board, task: search.task }),
  loader: async ({ params: { workspaceId, projectId }, deps }) => {
    const project = await getProject(projectId)
    if (!project || project.workspace_id !== workspaceId) throw notFound({ routeId: "__root__" })
    const linkedTask =
      deps.task && !deps.board
        ? await getTask(deps.task).catch((error) => {
            if (error instanceof ApiError && error.status === 404) return null
            throw error
          })
        : null
    const boardId =
      deps.board ??
      (linkedTask?.project_id === projectId ? linkedTask.board_id : undefined)
    const [board, members, boards] = await Promise.all([
      getBoard(projectId, boardId),
      listMembers(workspaceId),
      listBoards(projectId),
    ])
    const [projectTeams, grants, roles] = board.can_manage
      ? await Promise.all([
          listProjectTeams(projectId),
          listProjectGrants(projectId),
          listProjectRoles(projectId),
        ])
      : [board.teams, [], []]
    const task = board.tasks.find((item) => item.task_id === deps.task)
    return {
      project,
      snapshot: board,
      members,
      projectTeams,
      grants,
      roles,
      boards,
      task,
    }
  },
  pendingComponent: () => (
    <div
      className="flex flex-col gap-4"
      role="status"
      aria-label="Loading board"
    >
      <Skeleton className="h-9 w-2/5" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((column) => (
          <Skeleton className="h-72" key={column} />
        ))}
      </div>
    </div>
  ),
  errorComponent: ProjectLoadError,
  component: ProjectDetailRoute,
})

function ProjectLoadError({ error, reset }: { error: Error; reset(): void }) {
  const router = useRouter()
  const { workspaceId } = Route.useParams()
  return (
    <Alert variant="destructive">
      <AlertDescription className="flex flex-wrap items-center gap-3">
        {error instanceof ApiError &&
        (error.status === 403 || error.status === 404)
          ? "This project is unavailable or you no longer have access."
          : "The project board could not be loaded."}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void router.invalidate().then(reset)
          }}
        >
          Try again
        </Button>
        <Link className="vynzo-link" to="/workspaces/$workspaceId/projects" params={{ workspaceId }}>
          Projects
        </Link>
      </AlertDescription>
    </Alert>
  )
}

type Detail = TaskDetail | SettingsDetail

function ProjectDetailRoute() {
  const { projectId } = Route.useParams()
  const { snapshot } = Route.useLoaderData()
  const { task } = Route.useSearch()
  const memberId = getAuthMember()?.member_id
  return (
    <ProjectBoard
      key={`${memberId}:${projectId}:${snapshot.board.board_id}:${task ?? ""}`}
    />
  )
}

function ProjectBoard() {
  const {
    project,
    snapshot,
    members,
    projectTeams,
    grants,
    roles,
    boards,
    task: linkedTask,
  } = Route.useLoaderData()
  const { workspaceId, projectId } = Route.useParams()
  const workspace = workspaceRouteApi.useLoaderData()
  const memberId = getAuthMember()?.member_id
  const canAudit =
    workspace.owner_member_id === memberId ||
    members.some(
      (member) =>
        member.member_id === memberId &&
        member.status === "active" &&
        ["OWNER", "ADMIN"].includes(member.role_code)
    )
  const router = useRouter()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<Detail | null>(() =>
    linkedTask ? { type: "task", task: linkedTask } : null
  )
  const { task: linkedTaskId, view, team: selectedTeam } = Route.useSearch()
  const activeView = view === "integrations" && !snapshot.can_manage ? "board" : view ?? "board"
  const [preview, setPreview] = useState<Task[] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const refresh = useCallback(() => router.invalidate({ sync: true }), [router])
  const { status, revision: liveRevision } = useBoardConnection(projectId, refresh)
  const [manualRevision, setManualRevision] = useState(0)
  const revision = liveRevision + manualRevision
  const refreshPage = async () => {
    await refresh()
    setManualRevision((previous) => previous + 1)
  }
  const canManageColumns = snapshot.can_manage_columns ?? snapshot.can_manage
  const canDeleteTasks = snapshot.can_delete_tasks ?? snapshot.can_manage
  if (
    (detail?.type === "new-task" && !snapshot.can_write) ||
    (detail?.type === "column" && !canManageColumns) ||
    ((detail?.type === "board" || detail?.type === "project") && !snapshot.can_manage)
  ) {
    setDetail(null)
  }
  const activeBoard = boards.find(
    (board) => board.board_id === snapshot.board.board_id
  )
  const openTask = (taskId: string, boardId?: string) => {
    const task = snapshot.tasks.find((item) => item.task_id === taskId)
    if (task) {
      setDetail({ type: "task", task })
      return
    }
    void navigate({
      to: "/workspaces/$workspaceId/projects/$projectId",
      params: { workspaceId, projectId },
      search: (current) => ({ ...current, task: taskId, board: boardId }),
    })
  }
  const switchBoard = (boardId?: string) =>
    navigate({
      to: "/workspaces/$workspaceId/projects/$projectId",
      params: { workspaceId, projectId },
      search: boardId ? { board: boardId } : {},
    })
  const closeDetail = () => {
    setDetail(null)
    if (linkedTaskId) {
      void navigate({
        to: "/workspaces/$workspaceId/projects/$projectId",
        params: { workspaceId, projectId },
        search: (current) => ({ ...current, board: snapshot.board.board_id, task: undefined }),
        replace: true,
      })
    }
  }

  const columns = [...snapshot.columns].sort(
    (left, right) => left.position - right.position
  )
  const tasks = preview ?? snapshot.tasks
  const memberNames = new Map(
    members
      .filter((member) => member.status === "active")
      .map((member) => [member.member_id, member.name])
  )
  const finish = async (
    action: Promise<unknown>,
    message: string,
    close = true
  ) => {
    await action
    await refresh()
    setNotice(message)
    setManualRevision((previous) => previous + 1)
    if (close) closeDetail()
  }

  const move = async (
    task: Task,
    columnId: string,
    position: number,
    fromSheet = false
  ) => {
    if (preview) return
    setActionError(null)
    setNotice(null)
    setPreview(previewTaskMove(tasks, task, columnId, position))
    try {
      const updated = await moveTask(
        task.task_id,
        columnId,
        position,
        task.version
      )
      await refresh()
      if (fromSheet) {
        setDetail((current) =>
          current?.type === "task" && current.task.task_id === updated.task_id
            ? { type: "task", task: updated }
            : current
        )
      }
      setNotice(`Moved ${task.title}.`)
    } catch (cause) {
      await refresh()
      throw cause
    } finally {
      setPreview(null)
    }
  }

  const showMoveError = (cause: unknown) =>
    setActionError(
      cause instanceof ApiError && cause.status === 409
        ? "The board changed elsewhere and was refreshed. Try the move again."
        : cause instanceof Error
          ? cause.message
          : "Unable to move task"
    )

  const projectActions = (
          <>
            {snapshot.can_write ? (
              <Button
                type="button"
                aria-label="New task"
                title="New task"
                onClick={() => setDetail({ type: "new-task" })}
              >
                <Plus data-icon="inline-start" aria-hidden="true" /> <span className="hidden sm:inline">New task</span>
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              aria-label="Teams"
              title="Teams"
              onClick={() => {
                setActionError(null)
                void navigate({ from: Route.fullPath, search: { view: "teams" } })
              }}
            >
              <Members data-icon="inline-start" aria-hidden="true" /> <span className="hidden lg:inline">Teams</span>
            </Button>
            {snapshot.can_manage ? (
              <Button
                type="button"
                variant="outline"
                aria-label="Project settings"
                title="Project settings"
                onClick={() => setDetail({ type: "project" })}
              >
                <Settings2 data-icon="inline-start" aria-hidden="true" /> <span className="hidden lg:inline">Project settings</span>
              </Button>
            ) : null}
          </>
  )

  return (
    <section
      className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-5"
      aria-labelledby="project-title"
    >
      <h1 id="project-title" className="text-xl font-semibold tracking-tight wrap-anywhere lg:sr-only">
        {project.name}
      </h1>
      {activeView === "integrations" && <PageToolbar action={projectActions} onRefresh={refreshPage} />}
      {linkedTaskId && !linkedTask ? (
        <Alert variant="destructive" role="alert">
          <AlertDescription>This task is no longer available.</AlertDescription>
        </Alert>
      ) : null}
      <Tabs className="min-w-0 flex-1 gap-3 sm:gap-4" value={activeView} onValueChange={(next) => {
        if (projectViews.includes(next as ProjectView)) {
          void navigate({ from: Route.fullPath, search: (current) => ({ ...current, view: next as ProjectView }), replace: true })
        }
      }}>
        <TabsList aria-label="Project views" variant="line" className="h-auto! w-full flex-wrap justify-start border-b border-border pb-1.5 [&_[role=tab]]:min-h-8 [&_[role=tab]]:flex-none [&_[role=tab]]:px-2 pointer-coarse:[&_[role=tab]]:min-h-11 lg:[&_[role=tab]]:px-4">
          <TabsTrigger value="board">Board</TabsTrigger>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="teams">Teams</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="productivity">Planning</TabsTrigger>
          {snapshot.can_manage ? (
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
          ) : null}
        </TabsList>
        <TabsContent value="overview"><ProjectOverview projectId={projectId} revision={revision} onOpenTask={openTask} actions={projectActions} onRefresh={refreshPage} /></TabsContent>
        <TabsContent value="board" className="flex min-w-0 flex-col gap-3">
          <ProjectBoardPanel
            actions={projectActions}
            onRefresh={refreshPage}
            boardId={snapshot.board.board_id}
            filterStorageKey={`vynzo:board-filters:${memberId}:${projectId}:${snapshot.board.board_id}`}
            boards={boards}
            columns={columns}
            teams={snapshot.teams}
            tasks={tasks}
            memberNames={memberNames}
            status={status}
            canWrite={snapshot.can_write}
            canManage={snapshot.can_manage}
            canManageColumns={canManageColumns}
            isMoving={preview !== null}
            notice={notice}
            actionError={actionError}
            onSwitchBoard={(boardId) => {
              void switchBoard(boardId)
            }}
            onBoardSettings={(creating) =>
              setDetail({ type: "board", creating })
            }
            onOpenTask={(task) => setDetail({ type: "task", task })}
            onAddTask={(columnId) => setDetail({ type: "new-task", columnId })}
            onColumnSettings={(columnId) =>
              setDetail({ type: "column", columnId })
            }
            onMove={(task, columnId, position) => {
              void move(task, columnId, position).catch(showMoveError)
            }}
          />
        </TabsContent>
        <TabsContent value="teams">
          <ProjectTeams project={project} teams={projectTeams} members={members} grants={grants} selectedId={selectedTeam}
            snapshot={snapshot} revision={revision} refresh={refreshPage}
            onOpen={(team) => navigate({ from: Route.fullPath, search: { view: "teams", team } })}
            onTask={(teamId) => setDetail({ type: "new-task", teamId })} />
        </TabsContent>
        <TabsContent value="activity" className="flex flex-col">
          <ProjectActivity projectId={projectId} revision={revision} actions={projectActions} onRefresh={refreshPage} />
        </TabsContent>
        <TabsContent value="productivity" className="flex flex-col">
          <ProductivityPanel
            actions={projectActions}
            onRefresh={refreshPage}
            projectId={projectId}
            tasks={snapshot.tasks}
            columns={columns}
            teams={snapshot.teams}
            onChange={refresh}
            onOpenTask={openTask}
            canManage={snapshot.can_manage}
            revision={revision}
          />
        </TabsContent>
        {snapshot.can_manage ? (
          <TabsContent value="integrations">
            <ProjectIntegrations
              revision={revision}
              projectId={projectId}
              workspaceId={workspaceId}
              columns={columns}
              isPrimaryBoard={activeBoard?.is_primary ?? false}
              teams={snapshot.teams}
              canAudit={canAudit}
              onChange={refresh}
            />
          </TabsContent>
        ) : null}
      </Tabs>
      {detail?.type === "task" || detail?.type === "new-task" ? (
        <ProjectTaskSheet
          detail={detail}
          projectId={projectId}
          revision={revision}
          snapshot={snapshot}
          columns={columns}
          tasks={tasks}
          memberNames={memberNames}
          canDeleteTasks={canDeleteTasks}
          finish={finish}
          closeDetail={closeDetail}
          refresh={refresh}
          move={move}
          openTask={openTask}
          reloadTask={async (taskId) => {
            const task = await getTask(taskId).catch((error) => {
              if (error instanceof ApiError && error.status === 404) return null
              throw error
            })
            setDetail(task ? { type: "task", task } : null)
          }}
        />
      ) : null}
      {detail && detail.type !== "task" && detail.type !== "new-task" ? (
        <ProjectSettingsDialog
          detail={detail}
          project={project}
          snapshot={snapshot}
          columns={columns}
          activeBoard={activeBoard}
          members={members}
          grants={grants}
          roles={roles}
          refresh={refresh}
          finish={finish}
          switchBoard={switchBoard}
          closeDetail={closeDetail}
          onArchiveProject={() =>
            navigate({
              to: "/workspaces/$workspaceId/projects",
              params: { workspaceId },
            })
          }
        />
      ) : null}
    </section>
  )
}
