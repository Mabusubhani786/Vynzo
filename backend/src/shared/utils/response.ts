import { z } from "zod";
import {
  ResponseFormatter,
  Status,
  type ErrorResponse,
  type SuccessResponse,
} from "../../helper/response.formatter.ts";

/**
 * Compatibility adapters around the shared response formatter.
 * Route handlers keep using ok/created/message/paginated/fail; every envelope
 * is produced by ResponseFormatter.
 */

export interface PaginationMeta {
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
}

export interface ResponseMeta {
  requestId?: string;
  pagination?: PaginationMeta;
}

export interface SuccessOptions {
  message?: string;
  meta?: ResponseMeta;
}

export type SuccessEnvelope<T> = SuccessResponse<T>;
export type ErrorEnvelope = ErrorResponse;

const withMessage = <T extends { message: string }>(response: T, text?: string): T =>
  text === undefined ? response : { ...response, message: text };

export const ok = <T>(data: T, options?: SuccessOptions): SuccessEnvelope<T> => {
  const pagination = options?.meta?.pagination;
  const total =
    pagination?.total ??
    (Array.isArray(data)
      ? data.length
      : data === null || data === undefined
        ? 0
        : 1);
  const response = ResponseFormatter.success(
    data,
    "data",
    "fetched",
    total,
    pagination ? { page: pagination.page, limit: pagination.perPage } : undefined,
  );
  return withMessage(response, options?.message);
};

export const created = <T>(data: T, options?: SuccessOptions): SuccessEnvelope<T> =>
  withMessage(
    ResponseFormatter.success(data, "data", "created", 1),
    options?.message ?? "Created successfully",
  );

export const message = (
  text: string,
  _options?: Omit<SuccessOptions, "message">,
): SuccessEnvelope<null> => withMessage(ResponseFormatter.success(null, "data", "fetched", 0), text);

export const paginated = <T>(
  data: T[],
  pagination: PaginationMeta,
  options?: Omit<SuccessOptions, "meta">,
): SuccessEnvelope<T[]> => {
  const response = ResponseFormatter.success(data, "data", "listed", pagination.total, {
    page: pagination.page,
    limit: pagination.perPage,
  });
  return withMessage(response, options?.message);
};

export const fail = (
  code: string,
  messageText: string,
  details?: unknown[],
): ErrorEnvelope => {
  const errorDetails = details ? { code, details } : code;
  return withMessage(
    ResponseFormatter.error("request", "INTERNAL_ERROR", errorDetails),
    messageText,
  );
};

const paginationResponseSchema = z.object({
  page: z.number().int(),
  total_pages: z.number().int(),
  total_records: z.number().int(),
  limit: z.number().int(),
  has_next: z.boolean(),
  has_prev: z.boolean(),
});

export const successSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    status: z.literal(Status.SUCCESS),
    message: z.string(),
    data,
    timestamp: z.string(),
    total_records: z.number().int().optional(),
    pagination: paginationResponseSchema.optional(),
  });

export const errorSchema = z.object({
  status: z.literal(Status.FAIL),
  message: z.string(),
  data: z.null(),
  error_details: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  timestamp: z.string(),
});

export const errorResponses = <const C extends readonly number[]>(...codes: C) =>
  Object.fromEntries(codes.map((code) => [code, errorSchema])) as Record<
    C[number],
    typeof errorSchema
  >;
