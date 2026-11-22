import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { SquareKanban } from "lucide-react";
import { isAuthenticated } from "@/lib/auth.ts";

export const Route = createFileRoute("/__authLayout")({
  beforeLoad: () => {
    if (isAuthenticated()) {
      throw redirect({ to: "/home" });
    }
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-5 bg-muted/30 p-4 sm:p-6">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <SquareKanban className="size-4" aria-hidden="true" />
          </div>
          <span className="text-sm font-semibold tracking-tight">Vynzo</span>
        </div>
        <div className="rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
          <Outlet />
        </div>
        <p className="text-center text-xs text-muted-foreground">
          Plan, assign, and track work together.
        </p>
      </div>
    </div>
  );
}
