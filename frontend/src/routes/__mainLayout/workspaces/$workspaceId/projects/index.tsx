import { useState } from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { ProjectForm } from "@/features/project/components/project-create-form.tsx"
import { ProjectList } from "@/features/project/components/project-list.tsx"
import {
  createProject,
  listProjects,
  listWorkspaceTeams,
} from "@/features/project/api.ts"
import { listMembers } from "@/features/workspace/api.ts"
import { canManageWorkspaceProjects } from "@/features/project/workspace-permissions.ts"
import { workspaceRouteApi } from "../route.tsx"

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/projects/"
)({
  loader: async ({ params: { workspaceId } }) => {
    const [projects, teams, members] = await Promise.all([
      listProjects(workspaceId),
      listWorkspaceTeams(workspaceId),
      listMembers(workspaceId),
    ])
    return { projects, teams, members }
  },
  pendingComponent: () => (
    <Skeleton aria-label="Loading projects" className="h-40 w-full" />
  ),
  component: WorkspaceProjectsPage,
})

function WorkspaceProjectsPage() {
  const { workspaceId } = Route.useParams()
  const { projects, teams, members } = Route.useLoaderData()
  const workspace = workspaceRouteApi.useLoaderData()
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()

  return (
    <section className="flex flex-col gap-5" aria-labelledby="projects-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="projects-title"
          className="text-xl font-semibold tracking-tight"
        >
          Projects
        </h2>
        {canManageWorkspaceProjects(workspace, members) ? (
          <Dialog open={creating} onOpenChange={setCreating}>
            <DialogTrigger render={<Button />}>
              <Plus data-icon="inline-start" aria-hidden="true" /> New project
            </DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-3rem)] overflow-auto">
              <DialogHeader>
                <DialogTitle>New project</DialogTitle>
                <DialogDescription>
                  Choose the first team and set up the project board.
                </DialogDescription>
              </DialogHeader>
              <ProjectForm
                teams={teams.filter((team) => team.status === "active")}
                onSave={async (input) => {
                  const project = await createProject(workspaceId, input)
                  setCreating(false)
                  await navigate({
                    to: "/workspaces/$workspaceId/projects/$projectId",
                    params: { workspaceId, projectId: project.project_id },
                  })
                }}
              />
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
      <ProjectList projects={projects} />
    </section>
  )
}
