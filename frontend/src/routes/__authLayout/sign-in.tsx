import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/features/auth/AuthForm.tsx";

export const Route = createFileRoute("/__authLayout/sign-in")({
  component: () => <AuthForm mode="sign-in" />,
});
