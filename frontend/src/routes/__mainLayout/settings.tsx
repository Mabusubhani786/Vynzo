import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth.tsx";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldTitle } from "@/components/ui/field";

export const Route = createFileRoute("/__mainLayout/settings")({ component: RouteComponent });

function RouteComponent() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Profile</h2>
        <FieldGroup>
          <Field>
            <FieldTitle>Name</FieldTitle>
            <p className="text-sm">{user?.name ?? "—"}</p>
          </Field>
          <Field>
            <FieldTitle>Email</FieldTitle>
            <p className="text-sm">{user?.email ?? "—"}</p>
          </Field>
        </FieldGroup>
      </Card>
      <Card className="flex items-center justify-between p-4 sm:p-5">
        <h2 className="font-semibold tracking-tight">Appearance</h2>
        <ThemeToggle />
      </Card>
    </div>
  );
}
