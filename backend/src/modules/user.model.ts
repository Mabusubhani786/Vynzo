import mongoose, { type Model } from "mongoose";
import { hashPassword, isPasswordHashed } from "@/helper/password.helper.ts";

export interface IUser {
  name: string;
  email: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  user_name?: string;
  password: string;
  is_active: boolean;
  created_date?: Date;
  updated_date?: Date;
  created_by?: string;
  updated_by?: string;
}

type UserDocument = mongoose.Document<unknown, object, IUser> & IUser;

const userSchema = new mongoose.Schema<UserDocument>(
  {
    name: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    first_name: { type: String, trim: true },
    middle_name: { type: String, trim: true },
    last_name: { type: String, trim: true },
    user_name: { type: String, trim: true, unique: true, sparse: true },
    password: { type: String, required: true, minlength: 8, select: false },
    is_active: { type: Boolean, default: true },
    created_by: { type: String, trim: true },
    updated_by: { type: String, trim: true },
  },
  {
    timestamps: {
      createdAt: "created_date",
      updatedAt: "updated_date",
    },
    collection: "users",
    versionKey: false,
  }
);

userSchema.index({ email: 1 }, { unique: true, sparse: true });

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

  const directPassword = update.password;
  const setPassword = update.$set?.password;

  if (typeof directPassword === "string" && !isPasswordHashed(directPassword)) {
    update.password = await hashPassword(directPassword);
  }

  if (typeof setPassword === "string" && !isPasswordHashed(setPassword)) {
    update.$set = {
      ...(update.$set ?? {}),
      password: await hashPassword(setPassword),
    };
  }

  this.setUpdate(update);
  next();
});

const User: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument>) ||
  mongoose.model<UserDocument>("User", userSchema);

export default User;
