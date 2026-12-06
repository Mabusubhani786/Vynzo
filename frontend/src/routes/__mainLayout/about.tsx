import { PageHeading } from "@/components/page-heading";
import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/__mainLayout/about")({ component: RouteComponent });

function RouteComponent() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeading visuallyHidden title="About Vynzo" />
      <Card className="flex flex-col gap-3 p-4 text-sm sm:p-5">
        <p>Vynzo organizes work as Workspace → Projects → Teams → Tasks.</p>
        <p className="text-muted-foreground">
          Every project has at least one team, and every task belongs to a team. Individual
          assignment is optional and never replaces team ownership.
        </p>
      </Card>
    </div>
  );
}
