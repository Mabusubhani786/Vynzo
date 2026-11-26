import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/__mainLayout/access-denied")({
  component: AccessDeniedPage,
});

function AccessDeniedPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="vynzo-panel vynzo-panel-pad flex flex-wrap gap-3">
        <Link to="/home" className="vynzo-btn">Go home</Link>
        <Link to="/sign-in" className="vynzo-btn vynzo-btn-secondary">Sign in</Link>
      </div>
    </div>
  );
}
