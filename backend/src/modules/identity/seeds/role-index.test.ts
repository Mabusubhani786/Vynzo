import { describe, expect, it, vi } from "vitest";
import { dropLegacyRoleIndex } from "./role-index.ts";

describe("legacy role index migration", () => {
  it("drops the role_code index when present", async () => {
    const dropIndex = vi.fn().mockResolvedValue(undefined);
    const collection = {
      indexes: async () => [{ name: "app_name_1_role_code_1" }],
      dropIndex,
    };

    expect(await dropLegacyRoleIndex(collection)).toBe(true);
    expect(dropIndex).toHaveBeenCalledWith("app_name_1_role_code_1");
  });

  it("does nothing when the legacy index is absent", async () => {
    const dropIndex = vi.fn().mockResolvedValue(undefined);
    const collection = {
      indexes: async () => [{ name: "app_name_1_code_1" }],
      dropIndex,
    };

    expect(await dropLegacyRoleIndex(collection)).toBe(false);
    expect(dropIndex).not.toHaveBeenCalled();
  });
});
