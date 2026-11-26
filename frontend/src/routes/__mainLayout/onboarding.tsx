import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/onboarding")({
  component: OnboardingPage,
});

function OnboardingPage() {
  return (
    <div className="flex flex-col gap-6">
      <ol className="vynzo-panel vynzo-panel-pad flex list-inside list-decimal flex-col gap-2 text-sm">
        <li>Create a workspace.</li>
        <li>Invite your teammates.</li>
        <li>Create your first project and board.</li>
      </ol>
      <Link to="/workspaces" className="vynzo-btn w-fit">Go to workspaces</Link>
    </div>
  );
}
