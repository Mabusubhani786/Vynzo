import { Link, createFileRoute } from "@tanstack/react-router";
import { SquareKanban, Users, FolderKanban } from "lucide-react";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/__mainLayout/home")({ component: RouteComponent });

function RouteComponent() {
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4 sm:p-5">
          <Link to="/workspaces" className="flex flex-col gap-2">
            <Users className="size-5 text-primary" aria-hidden="true" />
            <p className="font-semibold">Workspaces</p>
            <p className="text-sm text-muted-foreground">Create a workspace and invite your team.</p>
          </Link>
        </Card>
        <Card className="p-4 sm:p-5">
          <Link to="/workspaces" className="flex flex-col gap-2">
            <FolderKanban className="size-5 text-primary" aria-hidden="true" />
            <p className="font-semibold">Projects</p>
            <p className="text-sm text-muted-foreground">Every project starts with a team and a board.</p>
          </Link>
        </Card>
        <Card className="flex flex-col gap-2 p-4 sm:p-5">
          <SquareKanban className="size-5 text-primary" aria-hidden="true" />
          <p className="font-semibold">Tasks</p>
          <p className="text-sm text-muted-foreground">Open a board to see team-owned work.</p>
        </Card>
      </div>
    </div>
  );
}
