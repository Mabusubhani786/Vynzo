import mongoose, { type Model } from "mongoose";
import { hashPassword, isPasswordHashed } from "../../shared/auth/password.ts";

export interface IUser {
  app_name: string;
  user_id: string;
  workspace_id: string;
  role_codes: string[];
  role_id: string;
  role_name: string;
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  /** bcrypt hash at rest; never a plain password. */
  password: string;
  avatar?: string;
  is_active: boolean;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

type UserDocument = mongoose.Document<unknown, object, IUser> & IUser;

const userSchema = new mongoose.Schema<UserDocument>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    user_id: { type: String, required: true, trim: true, unique: true, sparse: true },
    workspace_id: { type: String, required: true, trim: true, sparse: true },
    role_codes: { type: [String], default: ["EMPLOYEE"] },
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
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "user",
    versionKey: false,
  },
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

// Distinct registration name so the legacy "User" model cannot win the cache lookup.
const User: Model<UserDocument> =
  (mongoose.models.IdentityUser as Model<UserDocument>) ||
  mongoose.model<UserDocument>("IdentityUser", userSchema);

export default User;
