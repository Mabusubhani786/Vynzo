import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { AuthMember } from "@/lib/auth.ts";
import * as auth from "@/lib/auth.ts";

interface AuthContextValue {
  member: AuthMember | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [member, setMember] = useState<AuthMember | null>(auth.getAuthMember());

  const value: AuthContextValue = {
    member,
    login: async (email, password) => {
      setMember(await auth.loginRequest(email, password));
    },
    register: async (name, email, password) => {
      setMember(await auth.registerRequest(name, email, password));
    },
    logout: async () => {
      await auth.logoutRequest();
      setMember(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
