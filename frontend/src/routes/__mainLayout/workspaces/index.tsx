import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useWorkspaces } from "@/features/workspace/context";
import { WorkspaceCreateForm } from "@/features/workspace/components/workspace-create-form";
import { NoData } from "@/components/no-data";
import { DataCard } from "@/components/data-card";
import { RecordDialog } from "@/components/record-dialog";
import { PageToolbar } from "@/components/page-toolbar";
import { matchesSearch } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/__mainLayout/workspaces/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { workspaces, create, loading, loadFailed, refresh } = useWorkspaces();
  const canCreate = useAppStore((store) =>
    Boolean(store.member && store.member.role_code !== "ADMIN")
  );
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const visible = workspaces.filter((workspace) =>
    matchesSearch(
      query,
      workspace.name,
      workspace.description,
      workspace.status
    )
  );

  return (
    <section aria-labelledby="workspaces-title" className="flex flex-1 flex-col gap-6">
      <PageToolbar
        search={{
          label: "Search workspaces",
          value: query,
          onChange: setQuery,
        }}
        onRefresh={refresh}
        id="workspaces-title"
        title="Workspaces"
        action={
          canCreate && (
            <RecordDialog
              open={creating}
              onOpenChange={setCreating}
              title="New workspace"
              description="Name the workspace where your team will manage projects."
              trigger={
                <Button aria-label="New workspace" title="New workspace">
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  <span className="hidden sm:inline">New workspace</span>
                </Button>
              }
            >
              <WorkspaceCreateForm
                onCreate={async (name) => {
                  const created = await create(name);
                  setCreating(false);
                  return created;
                }}
              />
            </RecordDialog>
          )
        }
      />

      {loading ? (
        <div
          role="status"
          aria-label="Loading workspaces"
          className="grid gap-4 sm:grid-cols-2"
        >
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : loadFailed ? (
        <Alert variant="destructive">
          <AlertDescription>Unable to load workspaces.</AlertDescription>
        </Alert>
      ) : visible.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((workspace) => (
            <DataCard
              key={workspace.workspace_id}
              title={workspace.name}
              description={workspace.description}
              meta={workspace.status}
              to={`/workspaces/${workspace.workspace_id}`}
            />
          ))}
        </div>
      ) : (
        <NoData fill
          text={
            workspaces.length
              ? "No workspaces match your search."
              : "No workspaces yet."
          }
        />
      )}
    </section>
  );
}
