import { PageHeading } from "@/components/page-heading";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/__mainLayout/onboarding")({
  component: OnboardingPage,
});

function OnboardingPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeading visuallyHidden title="Workspace onboarding" />
      <Card size="sm" className="px-3">
        <ol className="flex list-inside list-decimal flex-col gap-2">
          <li>Create a workspace.</li>
          <li>Invite your teammates.</li>
          <li>Create your first project and board.</li>
        </ol>
      </Card>
      <Button nativeButton={false} render={<Link to="/workspaces" />} className="w-fit">
        Go to workspaces
      </Button>
    </div>
  );
}
