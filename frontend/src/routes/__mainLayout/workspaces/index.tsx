import { useState } from "react";
import type { FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useWorkspaces } from "@/features/workspace/context.tsx";
import { NoData } from "@/components/no-data.tsx";
import { DataCard } from "@/components/data-card.tsx";
import { useAppStore } from "@/store/app-store.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/")({ component: RouteComponent });

function RouteComponent() {
  const { workspaces, create, loading } = useWorkspaces();
  const canCreate = useAppStore((store) => Boolean(store.member && store.member.role_code !== "ADMIN"));
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter a workspace name");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await create(name.trim());
      setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create workspace");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeading title="Workspaces" />
        <p role="status" className="text-sm text-muted-foreground">Loading workspaces…</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Workspaces" description="Choose a workspace to view its projects and members." />
      {canCreate ? (
        <Card>
          <form onSubmit={onSubmit} className="flex flex-col gap-3 p-4 sm:p-5">
            <FieldGroup>
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="workspace-name">New workspace name</FieldLabel>
                <div className="flex gap-2">
                  <Input
                    id="workspace-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "workspace-error" : undefined}
                    placeholder="Product team"
                  />
                  <Button type="submit" disabled={busy}>
                    {busy ? "Creating..." : "Create"}
                  </Button>
                </div>
                <FieldError id="workspace-error">{error}</FieldError>
              </Field>
            </FieldGroup>
          </form>
        </Card>
      ) : null}

      {workspaces.length === 0 ? (
        <NoData
          text={
            canCreate
              ? "No workspaces yet. Create your first one above."
              : "No workspaces assigned to you yet."
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {workspaces.map((workspace) => (
            <DataCard
              key={workspace.workspace_id}
              title={workspace.name}
              description={workspace.description}
              meta={`Status: ${workspace.status}`}
              to={`/workspaces/${workspace.workspace_id}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
