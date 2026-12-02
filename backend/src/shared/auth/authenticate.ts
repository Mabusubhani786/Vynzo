import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../errors/index.ts";
import { verifyAccessToken } from "./token.ts";

export interface AuthenticatedUser {
  id: string;
  user_id: string;
  workspace_id: string;
  role_code: string;
  role_id: string;
  role_name: string;
  app_name: string;
  name: string;
  email: string;
  first_name: string | undefined;
  middle_name: string | undefined;
  last_name: string | undefined;
  user_name: string | undefined;
  avatar: string | undefined;
  is_active: boolean;
  created_date: string | undefined;
  updated_date: string | undefined;
  created_by: string | undefined;
  updated_by: string | undefined;
  createdAt: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
  }
}

export const makeAuthenticate =
  (findUserById: (id: string) => Promise<AuthenticatedUser | null>) =>
  async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const userId = token ? verifyAccessToken(token) : null;
    if (!userId) throw new AppError(401, "unauthorized", "Unauthorized");
    const user = await findUserById(userId);
    if (!user?.is_active) throw new AppError(401, "unauthorized", "Unauthorized");
    request.authUser = user;
  };
