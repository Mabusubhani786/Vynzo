import mongoose, { type Model } from "mongoose";
import type {
  IUser,
  UserDocument,
} from "@/schemas/types/user.types.ts";
import { collectionOptions } from "./collection-options.ts";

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

export const User: Model<UserDocument> =
  (mongoose.models.IdentityUser as Model<UserDocument>) ||
  mongoose.model<UserDocument>("IdentityUser", userSchema);
