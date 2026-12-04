import { create } from "zustand";
import { readSession } from "@/lib/session-token.ts";

export interface SessionMember {
  member_id: string;
  name: string;
  email: string;
  role_id: string;
  role_name: string;
  role_code: string;
}

interface AppState {
  member: SessionMember | null;
  hydrate: () => void;
  clear: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  member: null,
  hydrate: () => {
    const session = readSession();
    if (!session) {
      set({ member: null });
      return;
    }
    const roleCode = session.member_data.role_code;
    set({
      member: {
        member_id: session.member_id,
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
  clear: () => set({ member: null }),
}));
