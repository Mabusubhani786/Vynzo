import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import type { AuthUser } from "@/lib/auth.ts";
import * as auth from "@/lib/auth.ts";

interface AuthContextValue {
  user: AuthUser | null;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(auth.getAuthUser());

  const value: AuthContextValue = {
    user,
    login: async (email, password) => {
      setUser(await auth.loginRequest(email, password));
    },
    register: async (name, email, password) => {
      setUser(await auth.registerRequest(name, email, password));
    },
    logout: async () => {
      await auth.logoutRequest();
      setUser(null);
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
