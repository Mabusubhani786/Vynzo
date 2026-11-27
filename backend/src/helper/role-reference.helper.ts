import mongoose from "mongoose";
import { Role } from "@/schemas/collections/role.schema.ts";
import { AppError } from "../shared/errors/index.ts";

export interface RoleReference {
  role_id: string;
  role_code: string;
  role_name: string;
}

export interface DerivedRoleFields {
  role_id: string;
  role_code: string;
  role_name: string;
}

const invalidReference = (message: string): AppError =>
  new AppError(400, "invalid_role_reference", message);

export const resolveRoleReference = async (roleId: string): Promise<RoleReference> => {
  if (!mongoose.Types.ObjectId.isValid(roleId)) {
    throw invalidReference("Role reference is not a valid id");
  }

  const role = (await Role.findOne({
    app_name: "vynzo",
    _id: new mongoose.Types.ObjectId(roleId),
  })
    .lean()
    .exec()) as { code?: unknown; name?: unknown } | null;

  if (!role || typeof role.code !== "string" || typeof role.name !== "string") {
    throw invalidReference("Role reference was not found");
  }

  return { role_id: roleId, role_code: role.code, role_name: role.name };
};

export const assertNoClientRoleId = (payload: object): void => {
  if (Object.prototype.hasOwnProperty.call(payload, "role_id")) {
    throw invalidReference("role_id cannot be supplied by the client");
  }
};

export const deriveRoleFields = async <T extends object>(
  payload: T,
  serverRoleId: string,
): Promise<T & DerivedRoleFields> => {
  assertNoClientRoleId(payload);
  const role = await resolveRoleReference(serverRoleId);
  return {
    ...payload,
    role_id: role.role_id,
    role_name: role.role_name,
    role_code: role.role_code,
  };
};

export const stripVersionKey = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map((item) => stripVersionKey(item)) as T;
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  const prototype = Object.getPrototypeOf(value) as object | null;
  if (prototype !== Object.prototype && prototype !== null) {
    return value;
  }

  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (key !== "__v") {
      result[key] = stripVersionKey(item);
    }
  }
  return result as T;
};
