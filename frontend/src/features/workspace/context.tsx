import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createWorkspace, listWorkspaces, type Workspace } from "./api.ts";
import { bootstrapAuth } from "@/lib/auth.ts";
import { useAppStore } from "@/store/app-store.ts";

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
  const userId = useAppStore((state) => state.user?.user_id ?? null);
  const [snapshot, setSnapshot] = useState<{ userId: string | null; workspaces: Workspace[] } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const workspaces = snapshot?.userId === userId ? snapshot.workspaces : [];
  const loading = Boolean(userId && snapshot?.userId !== userId);

  const refresh = useCallback(async () => {
    await bootstrapAuth();
    const requestUserId = useAppStore.getState().user?.user_id ?? null;
    const items = requestUserId ? await listWorkspaces() : [];
    if ((useAppStore.getState().user?.user_id ?? null) !== requestUserId) return;
    setSnapshot({ userId: requestUserId, workspaces: items });
    setSelectedId((current) =>
      current && items.some((item) => item.workspace_id === current)
        ? current
        : (items[0]?.workspace_id ?? null),
    );
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh).catch(() => {
      if ((useAppStore.getState().user?.user_id ?? null) === userId) setSnapshot({ userId, workspaces: [] });
    });
  }, [refresh, userId]);

  const create = async (name: string) => {
    const workspace = await createWorkspace(name);
    await refresh();
    setSelectedId(workspace.workspace_id);
    return workspace;
  };

  return (
    <WorkspaceContext.Provider
      value={{ workspaces, selectedId: loading || !userId ? null : selectedId, select: setSelectedId, create, refresh, loading }}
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
