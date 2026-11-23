import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createWorkspace, listWorkspaces, type Workspace } from "./api.ts";
import { bootstrapAuth } from "@/lib/auth.ts";

interface WorkspaceContextValue {
  workspaces: Workspace[];
  selectedId: string | null;
  select: (workspaceId: string) => void;
  create: (name: string) => Promise<Workspace>;
  refresh: () => Promise<void>;
  loading: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      await bootstrapAuth();
      const items = await listWorkspaces();
      setWorkspaces(items);
      setSelectedId((current) =>
        current && items.some((item) => item.workspace_id === current)
          ? current
          : (items[0]?.workspace_id ?? null),
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = async (name: string) => {
    const workspace = await createWorkspace(name);
    await refresh();
    setSelectedId(workspace.workspace_id);
    return workspace;
  };

  return (
    <WorkspaceContext.Provider
      value={{ workspaces, selectedId, select: setSelectedId, create, refresh, loading }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspaces() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspaces must be used within WorkspaceProvider");
  return context;
}
