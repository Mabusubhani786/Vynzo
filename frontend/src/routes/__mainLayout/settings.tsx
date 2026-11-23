import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth.tsx";
import { ThemeToggle } from "@/components/theme-toggle";

export const Route = createFileRoute("/__mainLayout/settings")({ component: RouteComponent });

function RouteComponent() {
  const { user } = useAuth();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="vynzo-page-title">Settings</h1>
        <p className="vynzo-subtitle">Your account and appearance preferences.</p>
      </div>
      <section className="vynzo-panel vynzo-panel-pad flex flex-col gap-3">
        <h2 className="vynzo-section-title">Profile</h2>
        <div className="vynzo-field">
          <span className="vynzo-label">Name</span>
          <p className="text-sm">{user?.name ?? "—"}</p>
        </div>
        <div className="vynzo-field">
          <span className="vynzo-label">Email</span>
          <p className="text-sm">{user?.email ?? "—"}</p>
        </div>
      </section>
      <section className="vynzo-panel vynzo-panel-pad flex items-center justify-between">
        <div>
          <h2 className="vynzo-section-title">Appearance</h2>
          <p className="vynzo-subtitle">Switch between light, dark and system themes.</p>
        </div>
        <ThemeToggle />
      </section>
    </div>
  );
}
