import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { hasZodFastifySchemaValidationErrors } from "fastify-type-provider-zod";
import { ZodError } from "zod";
import { logger } from "../utils/logger.ts";
import { fail } from "../utils/response.ts";

export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown[],
  ) {
    super(message);
  }
}

export const installErrorHandler = (server: FastifyInstance): void => {
  server.setErrorHandler(
    (error: unknown, request: FastifyRequest, reply: FastifyReply) => {
      if (error instanceof AppError) {
        return reply
          .code(error.statusCode)
          .send(fail(error.code, error.message, error.details));
      }
      if (hasZodFastifySchemaValidationErrors(error)) {
        const details = error.validation.map((issue) => ({
          field: issue.instancePath.replace(/^\//, ""),
          message: issue.message,
        }));
        return reply.code(422).send(fail("validation_error", "Validation failed", details));
      }
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        return reply.code(422).send(fail("validation_error", "Validation failed", details));
      }
      const code = (error as { code?: string } | null)?.code;
      if (code === "FST_ERR_CTP_BODY_TOO_LARGE") {
        return reply.code(413).send(fail("validation_error", "Request body is too large"));
      }
      if (code === "FST_ERR_CTP_INVALID_JSON_BODY") {
        return reply.code(400).send(fail("validation_error", "Invalid JSON body"));
      }
      // Local diagnostics: include a scrubbed message; never log raw headers or tokens.
      const detail =
        error instanceof Error && "cause" in error && error.cause
          ? `${error.message}: ${JSON.stringify(error.cause)}`
          : error instanceof Error
            ? error.message
            : String(error);
      const scrubbed = detail
        .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
        .replace(/vynzo_refresh=[^;\s]*/gi, "vynzo_refresh=[redacted]")
        .slice(0, 300);
      logger.error(
        {
          reqId: request.id,
          name: error instanceof Error ? error.name : "Unknown",
          ...(process.env.NODE_ENV === "production" ? {} : { detail: scrubbed }),
        },
        "Unhandled request error",
      );
      return reply.code(500).send(fail("internal_error", "Internal server error"));
    },
  );
};
