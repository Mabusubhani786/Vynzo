import { describe, expect, it } from "vitest";
import LegacyUser from "../user.model.ts";
import Role from "./role.model.ts";
import User from "./user.model.ts";
import UserAuthToken from "./session.model.ts";

describe("canonical identity collection schemas", () => {
  it("uses a singular role collection with app-scoped keys and unique index", () => {
    expect(Role.collection.collectionName).toBe("role");
    expect(Role.schema.path("app_name")).toBeDefined();
    expect(Role.schema.path("role_code")).toBeDefined();
    expect(
      Role.schema.indexes().some(
        ([keys, options]) =>
          JSON.stringify(keys) === JSON.stringify({ app_name: 1, role_code: 1 }) &&
          options?.unique === true,
      ),
    ).toBe(true);
  });

  it("uses a singular user collection with a default member role", () => {
    expect(User.collection.collectionName).toBe("user");
    expect(User.schema.path("app_name")).toBeDefined();
    expect(new User({}).role_codes).toEqual(["MEMBER"]);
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
