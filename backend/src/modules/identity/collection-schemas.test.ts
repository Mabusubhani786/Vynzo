import { describe, expect, it } from "vitest";
import LegacyUser from "../user.model.ts";
import Role from "./role.model.ts";
import User from "./user.model.ts";
import UserAuthToken from "./session.model.ts";

describe("canonical identity collection schemas", () => {
  it("uses a singular role collection with app-scoped keys and unique index", () => {
    expect(Role.collection.collectionName).toBe("role");
    expect(Role.schema.path("app_name")).toBeDefined();
    expect(Role.schema.path("code")).toBeDefined();
    expect(Role.schema.path("name")).toBeDefined();
    expect(Role.schema.path("permissions")).toBeUndefined();
    expect(Role.schema.path("created_by")).toHaveProperty("defaultValue", "System");
    expect(Role.schema.path("updated_by")).toHaveProperty("defaultValue", "System");
    expect(
      Role.schema.indexes().some(
        ([keys, options]) =>
          JSON.stringify(keys) === JSON.stringify({ app_name: 1, code: 1 }) &&
          options?.unique === true,
      ),
    ).toBe(true);
  });

  it("uses a singular user collection with a default employee role", () => {
    expect(User.collection.collectionName).toBe("user");
    expect(User.schema.path("app_name")).toBeDefined();
    expect(User.schema.path("name")).toBeDefined();
    expect(User.schema.path("role_name")).toBeDefined();
    expect(new User({}).role_codes).toEqual(["EMPLOYEE"]);
    expect(new User({}).role_name).toBe("Employee");
    expect(new User({}).role_id).toBe("");
    expect(new User({}).created_by).toBe("System");
    expect(new User({}).updated_by).toBe("System");
  });

  it("uses a singular user_auth_token collection with app_name", () => {
    expect(UserAuthToken.collection.collectionName).toBe("user_auth_token");
    expect(UserAuthToken.schema.path("app_name")).toBeDefined();
  });

  it("does not collide with the legacy User model registration", () => {
    expect(LegacyUser.collection.collectionName).toBe("users");
    expect(User.collection.collectionName).toBe("user");
  });
});
