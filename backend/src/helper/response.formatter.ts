/**
 * Response status types
 */
export enum Status {
  SUCCESS = "SUCCESS",
  FAIL = "FAIL",
}

/**
 * Success response structure with conditional pagination
 */
export interface SuccessResponse<T> {
  status: Status.SUCCESS;
  message: string;
  data: T;
  timestamp: string;
  total_records?: number; // Only when no pagination
  pagination?: {
    page: number;
    total_pages: number;
    total_records: number;
    limit: number;
    has_next: boolean;
    has_prev: boolean;
  };
}

/**
 * Error response structure
 */
export interface ErrorResponse {
  status: Status.FAIL;
  message: string;
  data: null;
  error_details?: string | Record<string, any>;
  timestamp: string;
}

/**
 * Dynamic message generator for API responses
 */
export class MessageGenerator {
  /**
   * Generate success message based on resource and action
   * @param resource - Resource name (e.g., 'Member', 'Role', 'Product')
   * @param action - Action performed (e.g., 'created', 'fetched', 'updated')
   * @param count - Number of items (for plural/singular messages)
   */
  static success(resource: string, action: ActionType): string {
    const resourceFormatted = this.formatResource(resource);
    const actionFormatted = action === "listed" ? "fetched" : action;
    return `${resourceFormatted} ${actionFormatted} successfully`;
  }

  /**
   * Generate error message with details
   * @param resource - Resource name
   * @param errorType - Type of error
   * @param details - Additional error details
   */
  static error(
    resource: string,
    errorType: ErrorType,
    details?: string
  ): string {
    const resourceFormatted = this.formatResource(resource);

    const baseMessages: Record<ErrorType, string> = {
      NOT_FOUND: `${resourceFormatted} not found`,
      ALREADY_EXISTS: `${resourceFormatted} already exists`,
      CREATION_FAILED: `Failed to create ${resourceFormatted.toLowerCase()}`,
      UPDATE_FAILED: `Failed to update ${resourceFormatted.toLowerCase()}`,
      DELETE_FAILED: `Failed to delete ${resourceFormatted.toLowerCase()}`,
      FETCH_FAILED: `Failed to fetch ${resourceFormatted.toLowerCase()}`,
      VALIDATION_FAILED: `${resourceFormatted} validation failed`,
      UNAUTHORIZED: `Unauthorized to access ${resourceFormatted.toLowerCase()}`,
      FORBIDDEN: `Access to ${resourceFormatted.toLowerCase()} is forbidden`,
      INTERNAL_ERROR: `Internal error processing ${resourceFormatted.toLowerCase()}`,
    };

    const message = baseMessages[errorType];
    return details ? `${message}: ${details}` : message;
  }

  /**
   * Format resource name (capitalize, handle special cases)
   */
  private static formatResource(resource: string): string {
    // Remove collection suffix if present (e.g., 'roles' -> 'Role')
    const singular = resource.replace(/s$/, "");
    return singular.charAt(0).toUpperCase() + singular.slice(1);
  }

  /**
   * Format action verb (past tense)
   */
  private static formatAction(action: ActionType): string {
    return action;
  }
}

/**
 * Available action types for success messages
 */
export type ActionType =
  | "created"
  | "fetched"
  | "updated"
  | "deleted"
  | "listed"
  | "searched"
  | "restored"
  | "activated"
  | "deactivated";

/**
 * Available error types
 */
export type ErrorType =
  | "NOT_FOUND"
  | "ALREADY_EXISTS"
  | "CREATION_FAILED"
  | "UPDATE_FAILED"
  | "DELETE_FAILED"
  | "FETCH_FAILED"
  | "VALIDATION_FAILED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "INTERNAL_ERROR";

/**
 * Main Response Formatter Class
 */
export class ResponseFormatter {
  /**
   * Create success response with conditional pagination
   * @param data - Response data
   * @param resource - Resource name (e.g., 'role', 'member')
   * @param action - Action performed
   * @param totalRecords - Total number of records (required)
   * @param pagination - Optional pagination data (if provided, includes full pagination)
   */
  static success<T>(
    data: T,
    resource: string,
    action: ActionType,
    totalRecords: number,
    pagination?: {
      page: number;
      limit: number;
    }
  ): SuccessResponse<T> {
    const message = MessageGenerator.success(resource, action); // Remove count parameter

    const response: SuccessResponse<T> = {
      status: Status.SUCCESS,
      message,
      data,
      timestamp: new Date().toISOString(),
    };

    if (pagination) {
      const total_pages = Math.ceil(totalRecords / pagination.limit);
      response.pagination = {
        page: pagination.page,
        total_pages,
        total_records: totalRecords,
        limit: pagination.limit,
        has_next: pagination.page < total_pages,
        has_prev: pagination.page > 1,
      };
    } else {
      response.total_records = totalRecords;
    }

    return response;
  }

  /**
   * Create error response
   * @param resource - Resource name
   * @param errorType - Type of error
   * @param errorDetails - Detailed error information
   */
  static error(
    resource: string,
    errorType: ErrorType,
    errorDetails?: string | Record<string, any>
  ): ErrorResponse {
    const message = MessageGenerator.error(resource, errorType);

    return {
      status: Status.FAIL,
      message,
      data: null,
      ...(errorDetails && { error_details: errorDetails }),
      timestamp: new Date().toISOString(),
    };
  }
}

// Convenience exports for direct usage
export const successResponse = ResponseFormatter.success;
export const errorResponse = ResponseFormatter.error;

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

/** Compatibility shim for the legacy controllers. */
export const formatSuccessResponse = <T>(
  input: LegacySuccessInput<T>,
): SuccessResponse<T> => {
  const legacyPagination = input.pagination as
    | { count?: number; current_page?: number; total_record_count?: number }
    | undefined;
  const totalRecords =
    legacyPagination?.total_record_count ??
    (typeof input.totalRecordCount === "number" ? input.totalRecordCount : 0);

  const response = ResponseFormatter.success(
    input.data,
    "data",
    "fetched",
    totalRecords,
    legacyPagination
      ? {
          page: legacyPagination.current_page ?? 1,
          limit: legacyPagination.count ?? 10,
        }
      : undefined,
  );

  const {
    data: _data,
    message: _message,
    pagination: _pagination,
    totalRecordCount: _totalRecordCount,
    ...rest
  } = input;

  return { ...response, ...rest, message: input.message };
};

export const formatFailResponse = (input: LegacyFailInput): ErrorResponse => {
  const response = ResponseFormatter.error(
    "request",
    "INTERNAL_ERROR",
    input.data && input.data.length > 0 ? { details: input.data } : undefined,
  );
  return { ...response, message: input.message };
};
