import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/__authLayout/validate")({
  beforeLoad: () => {
    throw redirect({ to: "/sign-in", replace: true });
  },
});
