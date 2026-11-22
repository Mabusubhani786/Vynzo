import { z } from "zod";

/**
 * One envelope for every API response:
 *   success -> { data, message?, meta? }
 *   error   -> { error: { code, message, details? } }
 * No other response shape should be sent by a route.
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

export interface SuccessEnvelope<T> {
  data: T;
  message?: string;
  meta?: ResponseMeta;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

export const ok = <T>(data: T, options?: SuccessOptions): SuccessEnvelope<T> => ({
  data,
  ...(options?.message ? { message: options.message } : {}),
  ...(options?.meta ? { meta: options.meta } : {}),
});

export const created = <T>(data: T, options?: SuccessOptions): SuccessEnvelope<T> =>
  ok(data, { ...options, message: options?.message ?? "Created successfully" });

export const message = (
  text: string,
  options?: Omit<SuccessOptions, "message">,
): SuccessEnvelope<null> => ok(null, { ...options, message: text });

export const paginated = <T>(
  data: T[],
  pagination: PaginationMeta,
  options?: Omit<SuccessOptions, "meta">,
): SuccessEnvelope<T[]> =>
  ok(data, { ...options, meta: { pagination } });

export const fail = (
  code: string,
  message: string,
  details?: unknown[],
): ErrorEnvelope => ({
  error: {
    code,
    message,
    ...(details ? { details } : {}),
  },
});

/** Zod schemas mirror the same envelope so the generated OpenAPI cannot drift. */
export const paginationMetaSchema = z.object({
  page: z.number().int(),
  perPage: z.number().int(),
  total: z.number().int(),
  totalPages: z.number().int(),
  hasNext: z.boolean(),
});

export const responseMetaSchema = z.object({
  requestId: z.string().optional(),
  pagination: paginationMetaSchema.optional(),
});

export const successSchema = <T extends z.ZodTypeAny>(data: T) =>
  z.object({
    data,
    message: z.string().optional(),
    meta: responseMetaSchema.optional(),
  });

export const errorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.array(z.unknown()).optional(),
  }),
});

export const errorResponses = <const C extends readonly number[]>(...codes: C) =>
  Object.fromEntries(codes.map((code) => [code, errorSchema])) as Record<
    C[number],
    typeof errorSchema
  >;
