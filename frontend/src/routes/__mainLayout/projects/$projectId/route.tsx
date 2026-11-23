import { Link, Outlet, createFileRoute, getRouteApi } from "@tanstack/react-router";
import { getProject } from "@/features/project/api.ts";

export const projectRouteApi = getRouteApi("/__mainLayout/projects/$projectId");

export const Route = createFileRoute("/__mainLayout/projects/$projectId")({
  loader: ({ params }) => getProject(params.projectId),
  component: ProjectLayout,
});

function ProjectLayout() {
  const { projectId } = Route.useParams();
  const project = Route.useLoaderData();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="vynzo-page-title">{project.name}</h1>
        <p className="vynzo-subtitle">{project.description ?? "Project board and teams"}</p>
      </div>
      <nav aria-label="Project sections" className="flex gap-1 border-b border-border pb-2">
        <Link
          to="/projects/$projectId/board"
          params={{ projectId }}
          activeProps={{ className: "vynzo-nav-link-active" }}
          className="vynzo-nav-link"
        >
          Board
        </Link>
        <Link
          to="/projects/$projectId/teams"
          params={{ projectId }}
          activeProps={{ className: "vynzo-nav-link-active" }}
          className="vynzo-nav-link"
        >
          Teams
        </Link>
      </nav>
      <Outlet />
    </div>
  );
}
