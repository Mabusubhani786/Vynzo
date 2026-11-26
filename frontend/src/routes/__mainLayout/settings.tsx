import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth.tsx";
import { ThemeToggle } from "@/components/theme-toggle";

export const Route = createFileRoute("/__mainLayout/settings")({ component: RouteComponent });

function RouteComponent() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col gap-6">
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
        </div>
        <ThemeToggle />
      </section>
    </div>
  );
}
