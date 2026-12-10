import { Outlet, createFileRoute, redirect, useMatch } from "@tanstack/react-router";
import { AuthShell } from "@/components/auth-shell";
import { isAuthenticated } from "@/lib/auth.ts";

export const Route = createFileRoute("/__authLayout")({
  beforeLoad: () => {
    if (isAuthenticated()) throw redirect({ to: "/home" });
  },
  component: RouteComponent,
});

function RouteComponent() {
  const signIn = useMatch({ from: "/__authLayout/sign-in", shouldThrow: false });
  return (
    <AuthShell signIn={!!signIn}><Outlet /></AuthShell>
  );
}
