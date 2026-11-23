import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import type { Workspace } from "../api.ts";

interface Props {
  workspaces: Workspace[];
  selectedId: string | null;
  onSelect: (workspaceId: string) => void;
}

export function WorkspaceList({ workspaces, selectedId, onSelect }: Props) {
  if (workspaces.length === 0) {
    return <p className="vynzo-empty">No workspaces yet. Create your first one above.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {workspaces.map((workspace) => (
        <div key={workspace.workspace_id} className="vynzo-row">
          <div className="min-w-0">
            <Link
              to="/workspaces/$workspaceId"
              params={{ workspaceId: workspace.workspace_id }}
              className="font-medium hover:underline"
            >
              {workspace.name}
            </Link>
            {workspace.description ? (
              <p className="text-sm text-muted-foreground">{workspace.description}</p>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onSelect(workspace.workspace_id)}
              disabled={selectedId === workspace.workspace_id}
              className="vynzo-btn vynzo-btn-secondary"
            >
              {selectedId === workspace.workspace_id ? "Selected" : "Select"}
            </Button>
            <Link
              to="/workspaces/$workspaceId/members"
              params={{ workspaceId: workspace.workspace_id }}
              className="vynzo-link"
            >
              Members
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
