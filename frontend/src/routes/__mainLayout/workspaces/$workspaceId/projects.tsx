import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ProjectCreateForm } from "@/features/project/components/project-create-form.tsx";
import { ProjectList } from "@/features/project/components/project-list.tsx";
import { createProject, listProjects, type Project } from "@/features/project/api.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/projects")({
  component: WorkspaceProjectsPage,
});

function WorkspaceProjectsPage() {
  const { workspaceId } = Route.useParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listProjects(workspaceId)
      .then(setProjects)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Unable to load projects"),
      )
      .finally(() => setLoading(false));
  }, [workspaceId]);

  if (loading) {
    return (
      <div role="status" className="flex min-h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-semibold tracking-tight">Project</h2>
      </div>
      <ProjectCreateForm
        onCreate={async (name, teamName) => {
          const created = await createProject(workspaceId, name, teamName);
          setProjects((current) => [...current, created]);
          return created;
        }}
      />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <ProjectList projects={projects} />
    </div>
  );
}
