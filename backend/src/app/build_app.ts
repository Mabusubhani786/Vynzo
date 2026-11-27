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
import { registerAuthRoutes } from "../routes/auth.routes.ts";
import { registerWorkspaceRoutes } from "../routes/workspace.routes.ts";
import { registerDomainRoutes } from "../routes/domain.routes.ts";
import { registerMemberAccessRoutes } from "../routes/member_access.routes.ts";
import { registerCollectionRoutes } from "../routes/collection.routes.ts";
import { installErrorHandler } from "../shared/errors/index.ts";
import { logger } from "../shared/utils/logger.ts";
import { errorSchema, fail, ok, successSchema } from "../shared/utils/response.ts";

export interface BuildAppOptions {
  checkDb?: () => boolean;
  registerDocs?: boolean;
}

export const buildApp = async (options: BuildAppOptions = {}) => {
  const env = getEnv();
  const app = Fastify({ genReqId: () => randomUUID() }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: env.FRONTEND_ORIGIN.split(",").map((origin) => origin.trim()),
    credentials: true,
  });
  await app.register(cookie);
  await app.register(rateLimit, { global: false, max: env.RATE_LIMIT_MAX, timeWindow: "1 minute" });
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

  app.addHook("onRequest", async (request) => {
    logger.info(
      { reqId: request.id, method: request.method, url: request.url },
      "request received",
    );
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
      const database = checkDb() ? "up" : "down";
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
  registerCollectionRoutes(app);
  await app.ready();
  return app;
};
