import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../errors/index.ts";
import { verifyAccessToken } from "./token.ts";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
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
    if (!user) throw new AppError(401, "unauthorized", "Unauthorized");
    request.authUser = user;
  };
