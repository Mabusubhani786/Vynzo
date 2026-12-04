import type { FastifyReply, FastifyRequest } from "fastify";
import { AppError } from "../errors/index.ts";
import { verifyAccessToken } from "./token.ts";

export interface AuthenticatedMember {
  id: string;
  member_id: string;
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
  member_name: string | undefined;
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
    authMember?: AuthenticatedMember;
  }
}

export const makeAuthenticate =
  (findMemberById: (id: string) => Promise<AuthenticatedMember | null>) =>
  async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const memberId = token ? verifyAccessToken(token) : null;
    if (!memberId) throw new AppError(401, "unauthorized", "Unauthorized");
    const member = await findMemberById(memberId);
    if (!member?.is_active) throw new AppError(401, "unauthorized", "Unauthorized");
    request.authMember = member;
  };
