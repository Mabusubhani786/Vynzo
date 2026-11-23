import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { TeamList } from "@/features/project/components/team-list.tsx";
import { associateTeam, listProjectTeams } from "@/features/project/api.ts";
import { listWorkspaceTeams, type Team } from "@/features/workspace/api.ts";
import { projectRouteApi } from "./route.tsx";

export const Route = createFileRoute("/__mainLayout/projects/$projectId/teams")({
  component: ProjectTeamsPage,
});

function ProjectTeamsPage() {
  const { projectId } = Route.useParams();
  const project = projectRouteApi.useLoaderData();
  const [projectTeams, setProjectTeams] = useState<Team[]>([]);
  const [workspaceTeams, setWorkspaceTeams] = useState<Team[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void Promise.all([
      listProjectTeams(projectId),
      listWorkspaceTeams(project.workspace_id),
    ])
      .then(([inProject, inWorkspace]) => {
        setProjectTeams(inProject);
        setWorkspaceTeams(inWorkspace);
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load teams"));
  }, [projectId, project.workspace_id]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="vynzo-section-title">Teams</h2>
        <p className="vynzo-subtitle">Teams associated with this project own its tasks.</p>
      </div>
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
      <section className="flex flex-col gap-2">
        <h3 className="vynzo-label">In this project</h3>
        <TeamList teams={projectTeams} />
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="vynzo-label">Workspace teams</h3>
        <TeamList
          teams={workspaceTeams}
          associatedIds={projectTeams.map((team) => team.team_id)}
          onAssociate={async (teamId) => {
            await associateTeam(projectId, teamId);
            setProjectTeams((current) => [
              ...current,
              ...workspaceTeams.filter((team) => team.team_id === teamId),
            ]);
          }}
        />
      </section>
    </div>
  );
}
