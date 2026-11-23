import { Link, createFileRoute } from "@tanstack/react-router";
import { SquareKanban, Users, FolderKanban } from "lucide-react";

export const Route = createFileRoute("/__mainLayout/home")({ component: RouteComponent });

function RouteComponent() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="vynzo-page-title">Home</h1>
        <p className="vynzo-subtitle">Your teams, projects and work at a glance.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link to="/workspaces" className="vynzo-panel vynzo-panel-pad flex flex-col gap-2 hover:border-ring/50">
          <Users className="size-5 text-primary" aria-hidden="true" />
          <p className="font-semibold">Workspaces</p>
          <p className="text-sm text-muted-foreground">Create a workspace and invite your team.</p>
        </Link>
        <Link to="/workspaces" className="vynzo-panel vynzo-panel-pad flex flex-col gap-2 hover:border-ring/50">
          <FolderKanban className="size-5 text-primary" aria-hidden="true" />
          <p className="font-semibold">Projects</p>
          <p className="text-sm text-muted-foreground">Every project starts with a team and a board.</p>
        </Link>
        <div className="vynzo-panel vynzo-panel-pad flex flex-col gap-2">
          <SquareKanban className="size-5 text-primary" aria-hidden="true" />
          <p className="font-semibold">Tasks</p>
          <p className="text-sm text-muted-foreground">Open a board to see team-owned work.</p>
        </div>
      </div>
    </div>
  );
}
