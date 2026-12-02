import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/features/auth/AuthForm.tsx";

export const Route = createFileRoute("/__authLayout/sign-in")({
  validateSearch: (search: Record<string, unknown>): { returnTo?: string } => {
    const returnTo = search.returnTo;
    return typeof returnTo === "string" && returnTo.startsWith("/") &&
      !returnTo.startsWith("//") && !/[\\\r\n\t]/.test(returnTo) ? { returnTo } : {};
  },
  component: SignIn,
});

function SignIn() {
  return <AuthForm mode="sign-in" returnTo={Route.useSearch().returnTo} />;
}
