import { create } from "zustand";
import adminMenu from "@/config/menu-configs/admin.json";
import ownerMenu from "@/config/menu-configs/owner.json";
import { readSession } from "@/lib/session-token.ts";

export interface MenuItem {
  id: string;
  title: string;
  kind: "screen" | "action";
  to?: string;
  icon?: string;
  label?: string;
}

export interface MenuGroup {
  id: string;
  title: string;
  label?: string;
  icon?: string;
  to?: string;
  items: MenuItem[];
}

export interface SessionUser {
  user_id: string;
  name: string;
  email: string;
  role_id: string;
  role_name: string;
}

const menusByRole: Record<string, MenuGroup[]> = {
  Owner: (ownerMenu as { menus: MenuGroup[] }).menus,
  Admin: (adminMenu as { menus: MenuGroup[] }).menus,
};

interface AppState {
  user: SessionUser | null;
  menus: MenuGroup[];
  hydrate: () => void;
  clear: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  menus: [],
  hydrate: () => {
    const session = readSession();
    if (!session) {
      set({ user: null, menus: [] });
      return;
    }
    set({
      user: {
        user_id: session.user_id,
        name: session.name,
        email: session.email,
        role_id: session.role_id,
        role_name: session.role_name,
      },
      menus: menusByRole[session.role_name] ?? [],
    });
  },
  clear: () => set({ user: null, menus: [] }),
}));
