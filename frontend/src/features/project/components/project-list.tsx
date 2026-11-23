import { Link } from "@tanstack/react-router";
import type { Project } from "../api.ts";

export function ProjectList({ projects }: { projects: Project[] }) {
  if (projects.length === 0) return <p className="vynzo-empty">No projects yet.</p>;
  return (
    <div className="flex flex-col gap-2">
      {projects.map((project) => (
        <Link
          key={project.project_id}
          to="/projects/$projectId"
          params={{ projectId: project.project_id }}
          className="vynzo-row hover:border-ring/50"
        >
          <span className="font-medium">{project.name}</span>
          <span className="vynzo-badge">{project.team_ids.length} team</span>
        </Link>
      ))}
    </div>
  );
}
