import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/about")({ component: RouteComponent });

function RouteComponent() {
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <div>
        <h1 className="vynzo-page-title">About Vynzo</h1>
        <p className="vynzo-subtitle">A calm workspace for small teams to plan and track work.</p>
      </div>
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
