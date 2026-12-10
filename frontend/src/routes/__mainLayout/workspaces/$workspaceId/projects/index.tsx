import { useState } from "react"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { RecordDialog } from "@/components/record-dialog"
import { PageToolbar } from "@/components/page-toolbar"
import { matchesSearch } from "@/lib/utils"
import { NoData } from "@/components/no-data"
import { Skeleton } from "@/components/ui/skeleton"
import { ProjectForm } from "@/features/project/components/project-create-form.tsx"
import { ProjectList } from "@/features/project/components/project-list.tsx"
import {
  createProject,
  getProjectCapabilities,
  listProjects,
  listWorkspaceTeams,
} from "@/features/project/api.ts"

export const Route = createFileRoute(
  "/__mainLayout/workspaces/$workspaceId/projects/"
)({
  loader: async ({ params: { workspaceId } }) => {
    const [projects, teams, capabilities] = await Promise.all([
      listProjects(workspaceId),
      listWorkspaceTeams(workspaceId),
      getProjectCapabilities(workspaceId),
    ])
    return { projects, teams, capabilities }
  },
  pendingComponent: () => (
    <Skeleton role="status" aria-label="Loading projects" className="h-40 w-full" />
  ),
  component: WorkspaceProjectsPage,
})

function WorkspaceProjectsPage() {
  const { workspaceId } = Route.useParams()
  const { projects, teams, capabilities } = Route.useLoaderData()
  const [creating, setCreating] = useState(false)
  const navigate = useNavigate()
  const [query, setQuery] = useState("")
  const visible = projects.filter((project) =>
    matchesSearch(query, project.name, project.description, project.status)
  )

  return (
    <section className="flex flex-1 flex-col gap-6" aria-labelledby="projects-title">
      <PageToolbar
        search={{ label: "Search projects", value: query, onChange: setQuery }}
        id="projects-title"
        title="Projects"
        action={
          capabilities.can_create ? (
            <RecordDialog
              open={creating}
              onOpenChange={setCreating}
              title="New project"
              description="Choose the first team and set up the project board."
              trigger={
                <Button aria-label="New project" title="New project">
                  <Plus data-icon="inline-start" aria-hidden="true" />{" "}
                  <span className="hidden sm:inline">New project</span>
                </Button>
              }
            >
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
            </RecordDialog>
          ) : null
        }
      />

      {visible.length === 0 ? (
        <NoData fill text={projects.length ? "No projects match your search." : "No projects yet."} />
      ) : (
        <ProjectList projects={visible} />
      )}
    </section>
  )
}
