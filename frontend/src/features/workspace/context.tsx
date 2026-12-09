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
  loadFailed: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const memberId = useAppStore((state) => state.member?.member_id ?? null);
  const [snapshot, setSnapshot] = useState<{ memberId: string | null; workspaces: Workspace[]; loadFailed?: boolean } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const workspaces = snapshot?.memberId === memberId ? snapshot.workspaces : [];
  const loading = Boolean(memberId && snapshot?.memberId !== memberId);
  const loadFailed = snapshot?.memberId === memberId && snapshot.loadFailed === true;

  const refresh = useCallback(async () => {
    await bootstrapAuth();
    const requestMemberId = useAppStore.getState().member?.member_id ?? null;
    const items = requestMemberId ? await listWorkspaces() : [];
    if ((useAppStore.getState().member?.member_id ?? null) !== requestMemberId) return;
    setSnapshot({ memberId: requestMemberId, workspaces: items });
    setSelectedId((current) =>
      current && items.some((item) => item.workspace_id === current)
        ? current
        : (items[0]?.workspace_id ?? null),
    );
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refresh).catch(() => {
      if ((useAppStore.getState().member?.member_id ?? null) === memberId) {
        setSnapshot({ memberId, workspaces: [], loadFailed: true });
      }
    });
  }, [refresh, memberId]);

  const create = async (name: string) => {
    const workspace = await createWorkspace(name);
    await refresh();
    setSelectedId(workspace.workspace_id);
    return workspace;
  };

  return (
    <WorkspaceContext.Provider
      value={{ workspaces, selectedId: loading || loadFailed || !memberId ? null : selectedId, select: setSelectedId, create, refresh, loading, loadFailed }}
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
