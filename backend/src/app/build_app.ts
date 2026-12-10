import { randomUUID } from "node:crypto";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";
import { z } from "zod";
import {
  serializerCompiler,
  validatorCompiler,
  jsonSchemaTransform,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { getEnv } from "../config/env.ts";
import { isDbConnected } from "../infrastructure/db/health.ts";
import { disconnectPrisma } from "../infrastructure/db/prisma.ts";
import { registerAuthRoutes } from "../routes/auth.routes.ts";
import { registerWorkspaceRoutes } from "../routes/workspace.routes.ts";
import { registerDomainRoutes } from "../routes/domain.routes.ts";
import { registerMemberAccessRoutes } from "../routes/member_access.routes.ts";
import { registerCollaborationRoutes } from "../routes/collaboration.routes.ts";
import { registerProductivityRoutes } from "../routes/productivity.routes.ts";
import { installCollaborationEvents, notifyMember } from "../controllers/collaboration.controller.ts";
import { ProjectActivity, MemberNotification } from "../schemas/collections/collaboration.schema.ts";
import { ProjectEventOutbox, TaskRecurrence, WebhookDelivery } from "../schemas/collections/integration.schema.ts";
import { startDueReminders } from "../controllers/productivity.notifications.ts";
import { registerIntegrationRoutes } from "../routes/integration.routes.ts";
import { startIntegrationWorkers } from "../controllers/integration.controller.ts";
import { AppError, installErrorHandler } from "../shared/errors/index.ts";
import { logger } from "../shared/utils/logger.ts";
import { installProjectSockets } from "../shared/realtime/socket.ts";
import { errorSchema, fail, ok, serializeDocumentIds, successSchema } from "../shared/utils/response.ts";

export interface BuildAppOptions {
  checkDb?: () => boolean | Promise<boolean>;
  registerDocs?: boolean;
  startWorkers?: boolean;
}

export const buildApp = async (options: BuildAppOptions = {}) => {
  const env = getEnv();
  const app = Fastify({ genReqId: () => randomUUID(), requestIdHeader: false }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.addHook("onRequest", async (request, reply) => {
    reply.header("X-Request-Id", request.id);
  });
  app.addHook("preSerialization", async (_request, _reply, payload) =>
    serializeDocumentIds(payload),
  );

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.FRONTEND_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    exposedHeaders: ["Link", "X-Request-Id"],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: false,
    max: env.RATE_LIMIT_MAX,
    timeWindow: "1 minute",
    errorResponseBuilder: () => new AppError(429, "rate_limited", "Too many requests. Try again shortly."),
  });
  await app.register(swagger, {
    openapi: {
      openapi: "3.1.0",
      info: {
        title: "Vynzo API",
        version: "1.0.0",
        description: "REST v1 contract for Vynzo. Generated from Zod route schemas.",
      },
      tags: [{ name: "Identity", description: "Accounts and sessions" }],
      components: {
        securitySchemes: {
          bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
          cookieAuth: {
            type: "apiKey",
            in: "cookie",
            name: "vynzo_refresh",
          },
        },
      },
    },
    transform: jsonSchemaTransform,
  });

  const registerDocs = options.registerDocs ?? env.NODE_ENV !== "production";
  if (registerDocs) {
    await app.register(swaggerUi, { routePrefix: "/docs" });
  }

  app.addHook("preHandler", async (request) => {
    logger.info(
      { reqId: request.id, method: request.method, route: request.routeOptions.url },
      "request received",
    );
  });
  app.addHook("onResponse", async (request, reply) => {
    if (reply.statusCode >= 400 && reply.statusCode < 500) {
      logger.warn(
        { reqId: request.id, statusCode: reply.statusCode, method: request.method, route: request.routeOptions.url },
        "Request rejected",
      );
    }
  });

  installErrorHandler(app);

  const checkDb = options.checkDb ?? isDbConnected;
  app.get(
    "/api/v1/health",
    {
      schema: {
        tags: ["System"],
        summary: "Application and database health",
        response: {
          200: successSchema(
            z.object({
              status: z.string(),
              database: z.string(),
              timestamp: z.string(),
              uptimeSeconds: z.number(),
            }),
          ),
          503: errorSchema,
        },
      },
    },
    async (_request, reply) => {
      const database = await checkDb() ? "up" : "down";
      if (database === "down") {
        return reply.code(503).send(fail("unavailable", "Database unavailable"));
      }
      return ok({
        status: "ok",
        database,
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.round(process.uptime()),
      });
    },
  );

  registerAuthRoutes(app);
  registerWorkspaceRoutes(app);
  registerDomainRoutes(app);
  registerMemberAccessRoutes(app);
  registerProductivityRoutes(app);
  registerCollaborationRoutes(app);
  registerIntegrationRoutes(app);
  const unsubscribeCollaboration = installCollaborationEvents();
  app.addHook("onClose", async () => { unsubscribeCollaboration(); });
  if (options.startWorkers) {
    await Promise.all([
      ProjectActivity.init(), MemberNotification.init(), ProjectEventOutbox.init(), TaskRecurrence.init(), WebhookDelivery.init(),
    ]);
    const stopReminders = startDueReminders(notifyMember);
    const stopIntegrations = startIntegrationWorkers();
    app.addHook("onClose", async () => {
      stopReminders();
      stopIntegrations();
      await disconnectPrisma();
    });
  }
  installProjectSockets(app);
  await app.ready();
  return app;
};
