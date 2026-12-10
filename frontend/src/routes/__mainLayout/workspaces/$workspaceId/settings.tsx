import { Spinner } from "@/components/ui/spinner";
import { PageToolbar } from "@/components/page-toolbar";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { workspaceRouteApi } from "./route.tsx";
import { Card } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WorkspaceImage } from "@/features/workspace/workspace-image.tsx";
import { getWorkspaceImage, listMembers, updateWorkspace, type Workspace } from "@/features/workspace/api.ts";
import { downloadJson, exportAudit } from "@/features/integrations/api.ts";
import { useWorkspaces } from "@/features/workspace/context.tsx";
import { readSession } from "@/lib/session-token.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/settings")({
  loader: async ({ params: { workspaceId } }) => {
    const [members, { image }] = await Promise.all([listMembers(workspaceId), getWorkspaceImage(workspaceId)]);
    const role = members.find((member) => member.member_id === readSession()?.member_id)?.role_code;
    return { canEdit: role === "OWNER" || role === "ADMIN", image };
  },
  component: WorkspaceSettingsPage,
});

function WorkspaceSettingsPage() {
  const workspace = workspaceRouteApi.useLoaderData();
  const { canEdit, image } = Route.useLoaderData();
  return (
    <section aria-labelledby="workspace-settings-title" className="flex max-w-3xl flex-col gap-6">
      <PageToolbar id="workspace-settings-title" title="Workspace settings" />
      {canEdit ? <EditWorkspace key={workspace.workspace_id} workspace={workspace} image={image} /> : (
        <Card size="sm" className="px-3">
          <WorkspaceImage workspaceId={workspace.workspace_id} image={image} editable={false} onSaved={async () => {}} />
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
              <p className="text-sm">{workspace.owner_member_id}</p>
            </Field>
            <Field>
              <FieldTitle>Status</FieldTitle>
              <p className="text-sm">{workspace.status}</p>
            </Field>
          </FieldGroup>
        </Card>
      )}
    </section>
  );
}

function EditWorkspace({ workspace, image }: { workspace: Workspace; image: string | null }) {
  const router = useRouter();
  const { refresh } = useWorkspaces();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const [exportNotice, setExportNotice] = useState("");
  const exportAuditFile = async () => {
    setExporting(true);
    setExportError("");
    setExportNotice("");
    try {
      const data = await exportAudit(workspace.workspace_id);
      downloadJson(data, "vynzo-workspace-audit.json");
      setExportNotice(
        data.length === 0
          ? "This workspace has no audit entries yet. An empty audit export was downloaded."
          : "Workspace audit downloaded."
      );
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "Unable to export the workspace audit.");
    } finally {
      setExporting(false);
    }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      await updateWorkspace(workspace.workspace_id, {
        name: String(data.get("name") ?? ""),
        description: String(data.get("description") ?? ""),
      });
      setSaved(true);
      void Promise.allSettled([router.invalidate(), refresh()]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save workspace.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card size="sm" className="px-3">
      <WorkspaceImage workspaceId={workspace.workspace_id} image={image} editable onSaved={() => router.invalidate()} />
      <form onSubmit={submit} className="flex flex-col items-start gap-4">
        <FieldGroup>
          <Field><FieldLabel htmlFor="workspace-name">Name</FieldLabel><Input id="workspace-name" placeholder="Product team" name="name" defaultValue={workspace.name} required maxLength={100} /></Field>
          <Field><FieldLabel htmlFor="workspace-description">Description</FieldLabel><Textarea id="workspace-description" placeholder="Describe what this workspace is for" name="description" defaultValue={workspace.description ?? ""} maxLength={500} /></Field>
        </FieldGroup>
        {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
        {saved && <p role="status" className="text-sm text-muted-foreground">Workspace settings saved.</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy} aria-busy={busy}>
            {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
            Save changes
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={exporting}
            aria-busy={exporting}
            onClick={() => void exportAuditFile()}
          >
            {exporting && <Spinner data-icon="inline-start" aria-hidden="true" />}
            Export workspace audit
          </Button>
        </div>
        {exportError && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{exportError}</AlertDescription>
          </Alert>
        )}
        {exportNotice && (
          <p role="status" className="text-sm text-muted-foreground">{exportNotice}</p>
        )}
      </form>
    </Card>
  );
}
