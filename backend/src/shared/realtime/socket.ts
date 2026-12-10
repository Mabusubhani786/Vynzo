import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";
import { getEnv } from "@/config/env.ts";
import domainController from "@/controllers/domain.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { verifyAccessTokenClaims } from "@/shared/auth/token.ts";
import { AppError } from "@/shared/errors/index.ts";
import { logger } from "@/shared/utils/logger.ts";
import { onProjectChange, onWorkspaceAccessChange } from "./project-events.ts";

const room = (projectId: string) => `project:${projectId}`;
const membershipRoom = (workspaceId: string, memberId: string) =>
  `workspace-member:${JSON.stringify([workspaceId, memberId])}`;

type SocketIdentity = { subject: string; expiresAt: number; projectId: string };

async function authorize(subject: string, projectId: string) {
  const member = await identityController.findMemberById(subject);
  if (!member?.is_active) return null;
  try {
    const project = await domainController.getProject(member, projectId);
    return { workspaceId: project.workspace_id, memberId: member.member_id };
  } catch (error) {
    if (error instanceof AppError && [403, 404].includes(error.statusCode)) return null;
    throw error;
  }
}

export function installProjectSockets(app: FastifyInstance): void {
  const origins = getEnv().FRONTEND_ORIGIN.split(",").map((origin) => origin.trim());
  // Room membership is local to one API process.
  const io = new Server(app.server, {
    cors: { origin: origins },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      const allowed = !origin || origins.includes(origin);
      if (!allowed) logger.debug({ stage: "origin" }, "Board socket denied");
      callback(null, allowed);
    },
    maxHttpBufferSize: 16_384,
  });

  io.engine.on("connection_error", ({ code }) => {
    logger.debug({ stage: "transport", code }, "Board socket handshake failed");
  });

  io.use(async (socket, next) => {
    const started = performance.now();
    const { token, projectId } = socket.handshake.auth;
    const deny = (stage: string) => {
      logger.debug({ stage, elapsedMs: Math.round(performance.now() - started) }, "Board socket denied");
      next(new Error("Board access denied"));
    };
    if (typeof projectId !== "string" || !projectId.trim() || projectId.length > 100) return deny("project");
    const claims = typeof token === "string" && token.length <= 8192 ? verifyAccessTokenClaims(token) : null;
    if (!claims) return deny("token");
    try {
      const access = await authorize(claims.subject, projectId);
      if (!access) return deny("access");
      if (claims.expiresAt <= Date.now()) return deny("token");
      socket.data.identity = { ...claims, projectId } satisfies SocketIdentity;
      await socket.join([room(projectId), membershipRoom(access.workspaceId, access.memberId)]);
    } catch {
      logger.warn({ elapsedMs: Math.round(performance.now() - started) }, "Board socket authorization unavailable");
      return deny("server");
    }
    logger.debug({ stage: "joined", elapsedMs: Math.round(performance.now() - started) }, "Board socket authorized");
    next();
  });

  io.on("connection", (socket) => {
    const { expiresAt } = socket.data.identity as SocketIdentity;
    let expiry: ReturnType<typeof setTimeout> | undefined;
    const expire = () => {
      const remaining = expiresAt - Date.now();
      if (remaining <= 0) {
        socket.disconnect(true);
      } else {
        expiry = setTimeout(expire, Math.min(remaining, 2_147_483_647));
        expiry.unref();
      }
    };
    socket.once("disconnect", () => clearTimeout(expiry));
    expire();
  });

  const unsubscribe = onProjectChange((event) => {
    const accessBySubject = new Map<string, ReturnType<typeof authorize>>();
    void io.in(room(event.projectId)).fetchSockets().then((sockets) =>
      Promise.all(sockets.map(async (socket) => {
        const { subject, expiresAt } = socket.data.identity as SocketIdentity;
        if (expiresAt <= Date.now()) return socket.disconnect(true);
        const access = accessBySubject.get(subject) ?? authorize(subject, event.projectId);
        accessBySubject.set(subject, access);
        try {
          if (await access && expiresAt > Date.now()) {
            socket.emit("project:changed", { eventId: event.eventId, projectId: event.projectId });
          } else {
            socket.disconnect(true);
          }
        } catch {
          socket.disconnect(true);
          logger.warn("Board socket delivery authorization unavailable");
        }
      })),
    ).catch(() => logger.warn("Board socket room lookup failed"));
  });

  const unsubscribeMembership = onWorkspaceAccessChange(({ workspaceId, memberId, removed }) => {
    const memberRoom = io.in(membershipRoom(workspaceId, memberId));
    if (removed) {
      memberRoom.disconnectSockets(true);
      return;
    }
    void memberRoom.fetchSockets().then((sockets) => Promise.all(sockets.map(async (socket) => {
      const { subject, projectId } = socket.data.identity as SocketIdentity;
      try {
        if (await authorize(subject, projectId)) socket.emit("project:access-changed");
        else socket.disconnect(true);
      } catch {
        socket.disconnect(true);
        logger.warn("Board socket membership recheck unavailable");
      }
    }))).catch(() => logger.warn("Board socket membership room lookup failed"));
  });

  app.addHook("preClose", async () => {
    unsubscribe();
    unsubscribeMembership();
    io.disconnectSockets(true);
    io.engine.close();
  });
}
