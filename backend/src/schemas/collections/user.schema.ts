import mongoose, { type Model } from "mongoose";
import { deriveRoleFields } from "@/helper/role-reference.helper.ts";
import { hashPassword, isPasswordHashed } from "@/shared/auth/password.ts";
import type {
  IUser,
  UserDocument,
  UserRecord,
} from "@/schemas/types/user.types.ts";
import { collectionOptions } from "./collection-options.ts";
import { resolveRole } from "./role.schema.ts";
import { Workspace } from "./workspace.schema.ts";

export const userSchema = new mongoose.Schema<UserDocument>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    user_id: { type: String, required: true, trim: true, unique: true, sparse: true },
    workspace_id: { type: String, required: true, trim: true, sparse: true },
    role_code: { type: String, default: "EMPLOYEE" },
    role_id: { type: String, trim: true, default: "" },
    role_name: { type: String, trim: true, default: "Employee" },
    name: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    first_name: { type: String, trim: true },
    middle_name: { type: String, trim: true },
    last_name: { type: String, trim: true },
    user_name: { type: String, trim: true, unique: true, sparse: true },
    password: { type: String, required: true, minlength: 8, select: false },
    avatar: { type: String, trim: true },
    is_active: { type: Boolean, default: true },
    created_by: { type: String, trim: true, default: "System" },
    updated_by: { type: String, trim: true, default: "System" },
  },
  { ...collectionOptions, collection: "user" },
);

userSchema.index({ email: 1 }, { unique: true, sparse: true });
userSchema.index({ app_name: 1, workspace_id: 1 });

userSchema.pre("save", async function hashPasswordOnSave(next) {
  if (!this.isModified("password")) {
    next();
    return;
  }
  const rawPassword = this.get("password");
  if (typeof rawPassword !== "string" || isPasswordHashed(rawPassword)) {
    next();
    return;
  }
  this.set("password", await hashPassword(rawPassword));
  next();
});

userSchema.pre("findOneAndUpdate", async function hashPasswordOnUpdate(next) {
  const update = this.getUpdate() as
    | { password?: unknown; $set?: { password?: unknown } }
    | undefined;
  if (!update) {
    next();
    return;
  }
  if (typeof update.password === "string" && !isPasswordHashed(update.password)) {
    update.password = await hashPassword(update.password);
  }
  if (typeof update.$set?.password === "string" && !isPasswordHashed(update.$set.password)) {
    update.$set = { ...(update.$set ?? {}), password: await hashPassword(update.$set.password) };
  }
  this.setUpdate(update);
  next();
});

export const User: Model<UserDocument> =
  (mongoose.models.IdentityUser as Model<UserDocument>) ||
  mongoose.model<UserDocument>("IdentityUser", userSchema);

const DEFAULT_ROLE_CODE = "EMPLOYEE";

interface RawUser {
  _id: mongoose.Types.ObjectId;
  user_id: string;
  workspace_id: string;
  role_code?: string;
  role_id?: string;
  role_name?: string;
  app_name?: string;
  name?: string;
  email?: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  avatar?: string;
  is_active?: boolean;
  password: string;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

const toUserRecord = (doc: RawUser): UserRecord => ({
  id: String(doc._id),
  user_id: doc.user_id,
  workspace_id: doc.workspace_id,
  role_code: doc.role_code ?? DEFAULT_ROLE_CODE,
  role_id: doc.role_id ?? "",
  role_name: doc.role_name ?? (doc.role_code ?? DEFAULT_ROLE_CODE),
  app_name: doc.app_name ?? "vynzo",
  name: doc.name ?? "",
  email: doc.email ?? "",
  first_name: doc.first_name,
  middle_name: doc.middle_name,
  last_name: doc.last_name,
  user_name: doc.user_name,
  avatar: doc.avatar,
  is_active: doc.is_active ?? true,
  created_date: doc.created_date?.toISOString(),
  updated_date: doc.updated_date?.toISOString(),
  created_by: doc.created_by,
  updated_by: doc.updated_by,
  passwordHash: doc.password,
  createdAt: (doc.created_date ?? new Date()).toISOString(),
});

export const findUserByEmail = async (email: string): Promise<UserRecord | null> => {
  const doc = await User.findOne({ email }).select("+password").lean().exec();
  return doc ? toUserRecord(doc as unknown as RawUser) : null;
};

export const findUserById = async (id: string): Promise<UserRecord | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const doc = await User.findById(id).select("+password").lean().exec();
  return doc ? toUserRecord(doc as unknown as RawUser) : null;
};

export const createUser = async (input: {
  name: string;
  email: string;
  passwordHash: string;
  user_id: string;
  workspace_id: string;
}): Promise<UserRecord> => {
  const role = await resolveRole(undefined, [DEFAULT_ROLE_CODE]);
  const derived = await deriveRoleFields(
    {
      name: input.name,
      email: input.email,
      user_name: input.email,
      password: input.passwordHash,
      user_id: input.user_id,
      workspace_id: input.workspace_id,
    },
    role.role_id,
  );
  const doc = await User.create(derived);
  return toUserRecord(doc.toObject() as unknown as RawUser);
};

export const createIdentityWorkspace = async (input: {
  app_name: string;
  workspace_id: string;
  name: string;
  owner_user_id: string;
}): Promise<void> => {
  await Workspace.create(input);
};

export const updateUser = async (
  id: string,
  patch: { name?: string; updated_by?: string | undefined },
): Promise<UserRecord | null> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  const doc = await User.findByIdAndUpdate(
    id,
    { $set: { ...(patch.name !== undefined ? { name: patch.name } : {}), ...(patch.updated_by !== undefined ? { updated_by: patch.updated_by } : {}) } },
    { new: true, runValidators: true },
  )
    .select("+password")
    .lean()
    .exec();
  return doc ? toUserRecord(doc as unknown as RawUser) : null;
};

export const updatePasswordHash = async (id: string, passwordHash: string): Promise<void> => {
  if (!mongoose.Types.ObjectId.isValid(id)) return;
  await User.updateOne({ _id: id }, { $set: { password: passwordHash } }).exec();
};

export const canonicalUserId = async (
  id: string,
  session: mongoose.ClientSession | undefined,
): Promise<string> => {
  const conditions: Array<Record<string, unknown>> = [{ user_id: id }];
  if (mongoose.Types.ObjectId.isValid(id)) conditions.push({ _id: id });
  let query = User.findOne({ $or: conditions }).select("user_id").lean();
  if (session) query = query.session(session);
  const doc = await query.exec();
  return doc ? String(doc.user_id) : id;
};

export interface Member {
  id: string;
  name: string;
}

/** Maps both canonical user_id and Mongo _id to { id: canonical user_id, name }. */
export const resolveMembers = async (
  ids: string[],
  session: mongoose.ClientSession | undefined,
): Promise<Map<string, Member>> => {
  const unique = [...new Set(ids)].filter(Boolean);
  if (unique.length === 0) return new Map();
  const objectIds = unique.filter((id) => mongoose.Types.ObjectId.isValid(id));
  const conditions: Array<Record<string, unknown>> = [{ user_id: { $in: unique } }];
  if (objectIds.length > 0) conditions.push({ _id: { $in: objectIds } });
  let query = User.find({ $or: conditions }).select("user_id name user_name email").lean();
  if (session) query = query.session(session);
  const docs = await query.exec();
  const result = new Map<string, Member>();
  for (const doc of docs) {
    const member: Member = {
      id: String(doc.user_id),
      name: String(doc.name ?? doc.user_name ?? doc.email ?? "Unknown"),
    };
    result.set(String(doc.user_id), member);
    result.set(String(doc._id), member);
  }
  for (const id of unique) if (!result.has(id)) result.set(id, { id, name: "Unknown" });
  return result;
};
