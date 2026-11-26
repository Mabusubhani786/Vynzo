import { NoData } from "@/components/no-data.tsx";
import { DataCard } from "@/components/data-card.tsx";
import type { Project } from "../api.ts";

export function ProjectList({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return <NoData text="No projects yet." />;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => (
        <DataCard
          key={project.project_id}
          title={project.name}
          description={project.description}
          meta={`${project.team_ids.length} team(s) · ${project.status}`}
          to={`/workspaces/${project.workspace_id}/projects/${project.project_id}`}
        />
      ))}
    </div>
  );
}
