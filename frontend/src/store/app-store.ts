import { create } from "zustand";
import { readSession } from "@/lib/session-token.ts";

export interface SessionUser {
  user_id: string;
  name: string;
  email: string;
  role_id: string;
  role_name: string;
  role_code: string;
}

interface AppState {
  user: SessionUser | null;
  hydrate: () => void;
  clear: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  hydrate: () => {
    const session = readSession();
    if (!session) {
      set({ user: null });
      return;
    }
    const roleCode = session.user_data.role_code;
    set({
      user: {
        user_id: session.user_id,
        name: session.name,
        email: session.email,
        role_id: session.role_id,
        role_name: session.role_name,
        role_code: typeof roleCode === "string" && roleCode
          ? roleCode
          : session.role_name.toUpperCase().replaceAll(" ", "_"),
      },
    });
  },
  clear: () => set({ user: null }),
}));
