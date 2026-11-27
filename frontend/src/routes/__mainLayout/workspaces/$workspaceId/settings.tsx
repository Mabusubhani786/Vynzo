import { createFileRoute } from "@tanstack/react-router";
import { workspaceRouteApi } from "./route.tsx";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldTitle } from "@/components/ui/field";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/settings")({
  component: WorkspaceSettingsPage,
});

function WorkspaceSettingsPage() {
  const workspace = workspaceRouteApi.useLoaderData();
  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="font-semibold tracking-tight">Workspace settings</h2>
      <FieldGroup>
        <Field>
          <FieldTitle>Name</FieldTitle>
          <p className="text-sm">{workspace.name}</p>
        </Field>
        <Field>
          <FieldTitle>Description</FieldTitle>
          <p className="text-sm text-muted-foreground">{workspace.description ?? "—"}</p>
        </Field>
        <Field>
          <FieldTitle>Owner</FieldTitle>
          <p className="text-sm">{workspace.owner_user_id}</p>
        </Field>
        <Field>
          <FieldTitle>Status</FieldTitle>
          <p className="text-sm">{workspace.status}</p>
        </Field>
      </FieldGroup>
    </Card>
  );
}
