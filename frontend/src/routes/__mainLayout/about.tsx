import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/about")({ component: RouteComponent });

function RouteComponent() {
  return (
    <div className="flex flex-col gap-4">
      <div className="vynzo-panel vynzo-panel-pad flex flex-col gap-3 text-sm">
        <p>Vynzo organizes work as Workspace → Projects → Teams → Tasks.</p>
        <p className="text-muted-foreground">
          Every project has at least one team, and every task belongs to a team. Individual
          assignment is optional and never replaces team ownership.
        </p>
      </div>
    </div>
  );
}
