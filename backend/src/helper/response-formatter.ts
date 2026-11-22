import { fail, ok } from "../shared/utils/response.ts";

/**
 * Compatibility shim for the unregistered legacy controllers.
 * All responses now use the shared envelope from shared/utils/response.ts.
 */
interface LegacySuccessInput<T> {
  data: T;
  message: string;
  [key: string]: unknown;
}

interface LegacyFailInput {
  message: string;
  data?: unknown[];
  [key: string]: unknown;
}

export const formatSuccessResponse = <T>(input: LegacySuccessInput<T>) =>
  ok(input.data, { message: input.message });

export const formatFailResponse = (input: LegacyFailInput) =>
  fail("error", input.message, input.data && input.data.length > 0 ? input.data : undefined);

export type { ErrorEnvelope, SuccessEnvelope } from "../shared/utils/response.ts";
