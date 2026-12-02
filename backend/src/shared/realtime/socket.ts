import type { FastifyInstance } from "fastify";
import { Server } from "socket.io";
import { getEnv } from "@/config/env.ts";
import domainController from "@/controllers/domain.controller.ts";
import identityController from "@/controllers/identity.controller.ts";
import { verifyAccessToken } from "@/shared/auth/token.ts";
import { onProjectChange } from "./project-events.ts";

const room = (projectId: string) => `project:${projectId}`;

async function authorize(token: string, projectId: string): Promise<boolean> {
  const id = verifyAccessToken(token);
  if (!id) return false;
  const user = await identityController.findUserById(id);
  if (!user?.is_active) return false;
  try {
    await domainController.getProject({ user_id: user.user_id, email: user.email }, projectId);
    return true;
  } catch {
    return false;
  }
}

export function installProjectSockets(app: FastifyInstance): void {
  const origins = getEnv().FRONTEND_ORIGIN.split(",").map((origin) => origin.trim());
  // shortcut: rooms are local to one process, add a shared adapter before running API replicas.
  const io = new Server(app.server, {
    cors: { origin: origins },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      callback(null, !origin || origins.includes(origin));
    },
    maxHttpBufferSize: 16_384,
  });

  io.use(async (socket, next) => {
    const { token, projectId } = socket.handshake.auth;
    try {
      if (
        typeof token === "string" && token.length <= 8192 &&
        typeof projectId === "string" && projectId.length <= 100 &&
        await authorize(token, projectId)
      ) {
        socket.data.token = token;
        socket.data.projectId = projectId;
        return next();
      }
    } catch (error) {
      app.log.error({ err: error }, "Socket authentication failed");
    }
    next(new Error("Board access denied"));
  });

  io.on("connection", (socket) => {
    void socket.join(room(socket.data.projectId));
  });

  const unsubscribe = onProjectChange((event) => {
    void io.in(room(event.projectId)).fetchSockets()
      .then((sockets) => Promise.all(sockets.map(async (socket) => {
        if (await authorize(socket.data.token, event.projectId)) {
          socket.emit("project:changed", event);
        } else {
          socket.disconnect(true);
        }
      })))
      .catch((error: unknown) => app.log.error({ err: error }, "Socket delivery failed"));
  });

  app.addHook("preClose", async () => {
    unsubscribe();
    io.disconnectSockets(true);
    io.engine.close();
  });
}
