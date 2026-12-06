import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth-shell";
import { isAuthenticated } from "@/lib/auth.ts";

export const Route = createFileRoute("/__authLayout")({
  beforeLoad: () => {
    if (isAuthenticated()) throw redirect({ to: "/home" });
  },
  component: RouteComponent,
});

function RouteComponent() {
  return (
    <AuthShell><Outlet /></AuthShell>
  );
}
