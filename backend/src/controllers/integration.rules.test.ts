import { describe, expect, it } from "vitest";
import { recurrenceTaskId, validateWebhookUrl } from "./integration.rules.ts";

describe("integration policy", () => {
  it("accepts only explicitly configured HTTPS origins", () => {
    expect(validateWebhookUrl("https://hooks.example.test/vynzo", "https://hooks.example.test"))
      .toBe("https://hooks.example.test/vynzo");
    expect(() => validateWebhookUrl("https://other.example.test/vynzo", "https://hooks.example.test")).toThrow();
    expect(() => validateWebhookUrl("http://hooks.example.test/vynzo", "http://hooks.example.test")).toThrow();
  });
  it("uses the same task identifier when an occurrence is retried", () => {
    const date = new Date("2026-12-02");
    expect(recurrenceTaskId("fixed", date)).toBe(recurrenceTaskId("fixed", date));
    expect(recurrenceTaskId("fixed", date)).not.toBe(recurrenceTaskId("fixed", new Date("2026-12-03")));
  });
});
