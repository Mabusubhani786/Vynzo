import mongoose from "mongoose";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "./memory.repository.ts";
import { resolveRole } from "./mongo.repository.ts";
import Role from "./role.model.ts";
import { toPublicUser, updateProfile } from "./service.ts";
import type { PublicUser } from "./types.ts";

describe("role resolution", () => {
  afterEach(() => vi.restoreAllMocks());

  it("resolves a role by code when the user has no role_id", async () => {
    const id = new mongoose.Types.ObjectId();
    const findOne = vi.spyOn(Role, "findOne").mockReturnValue({
      lean: () => ({
        exec: async () => ({ _id: id, code: "OWNER", name: "Owner" }),
      }),
    } as never);

    const result = await resolveRole("", ["OWNER"]);

    expect(findOne).toHaveBeenCalledWith({ app_name: "vynzo", code: "OWNER" });
    expect(result).toEqual({ role_id: String(id), role_name: "Owner" });
  });

  it("records the user_name as updated_by on a profile update", async () => {
    const { repository } = createMemoryRepository();
    const user = await repository.createUser({
      name: "Seed Owner",
      email: "owner@example.com",
      passwordHash: "hashed",
      user_id: "owner-1",
      workspace_id: "ws-1",
    });

    const updated = await updateProfile(repository, user.id, { name: "New Name" });

    expect(updated.updated_by).toBe(user.user_name);
  });

  it("keeps role_name in the public user shape", () => {
    const user = { role_name: "Owner", name: "Seed Owner" } as unknown as PublicUser;

    const result = toPublicUser(user);

    expect(result).toHaveProperty("role_name", "Owner");
    expect(result).not.toHaveProperty("role");
  });
});
