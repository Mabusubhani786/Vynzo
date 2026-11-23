import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { SquareKanban } from "lucide-react";
import { isAuthenticated } from "@/lib/auth.ts";

export const Route = createFileRoute("/__authLayout")({
  beforeLoad: () => {
    if (isAuthenticated()) throw redirect({ to: "/home" });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="vynzo-hero">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <SquareKanban className="size-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Vynzo</span>
        </div>
        <div className="vynzo-hero-panel">
          <Outlet />
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Plan, assign, and track work together.
        </p>
      </div>
    </div>
  );
}
