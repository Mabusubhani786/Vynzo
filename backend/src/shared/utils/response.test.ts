import { z } from "zod";
import { describe, expect, it } from "vitest";
import {
  created,
  errorResponses,
  errorSchema,
  fail,
  message,
  ok,
  paginated,
  successSchema,
} from "./response.ts";

describe("common API response envelope", () => {
  it("formats a bare success as { data }", () => {
    expect(ok({ id: "1" })).toEqual({ data: { id: "1" } });
  });

  it("adds a message and meta when provided", () => {
    expect(ok([1, 2], { message: "Fetched", meta: { requestId: "req-1" } })).toEqual({
      data: [1, 2],
      message: "Fetched",
      meta: { requestId: "req-1" },
    });
  });

  it("formats a created response with a default or custom message", () => {
    expect(created({ id: "1" })).toEqual({
      data: { id: "1" },
      message: "Created successfully",
    });
    expect(created({ id: "1" }, { message: "Account created" })).toEqual({
      data: { id: "1" },
      message: "Account created",
    });
  });

  it("formats a message-only success", () => {
    expect(message("Signed out successfully")).toEqual({
      data: null,
      message: "Signed out successfully",
    });
  });

  it("formats a paginated success with pagination meta", () => {
    const pagination = { page: 2, perPage: 10, total: 25, totalPages: 3, hasNext: true };
    expect(paginated([1, 2], pagination, { message: "Fetched" })).toEqual({
      data: [1, 2],
      message: "Fetched",
      meta: { pagination },
    });
  });

  it("formats errors with and without details", () => {
    expect(fail("unauthorized", "Unauthorized")).toEqual({
      error: { code: "unauthorized", message: "Unauthorized" },
    });
    expect(fail("validation_error", "Validation failed", [{ field: "email" }])).toEqual({
      error: {
        code: "validation_error",
        message: "Validation failed",
        details: [{ field: "email" }],
      },
    });
  });

  it("exposes matching Zod schemas for the generated contract", () => {
    const userSchema = z.object({
      id: z.string(),
      name: z.string(),
      email: z.string(),
      createdAt: z.string(),
    });
    const successShape = successSchema(userSchema);
    expect(
      successShape.safeParse(ok({ id: "u1", name: "Ada", email: "a@b.co", createdAt: "x" }))
        .success,
    ).toBe(true);
    expect(errorSchema.safeParse(fail("conflict", "Conflict")).success).toBe(true);
    expect(errorResponses(401, 422)).toHaveProperty("401");
    expect(errorResponses(401, 422)).toHaveProperty("422");
  });
});
