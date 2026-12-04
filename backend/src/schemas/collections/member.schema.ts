import mongoose, { type Model } from "mongoose";
import type {
  IMember,
  MemberDocument,
} from "@/schemas/types/member.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const memberSchema = new mongoose.Schema<MemberDocument>(
  {
    app_name: { type: String, trim: true, default: "vynzo" },
    member_id: { type: String, required: true, trim: true, unique: true, sparse: true },
    workspace_id: { type: String, required: true, default: "", trim: true, sparse: true },
    role_code: { type: String, trim: true },
    role_id: { type: String, trim: true, default: "" },
    role_name: { type: String, trim: true },
    name: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    first_name: { type: String, trim: true },
    middle_name: { type: String, trim: true },
    last_name: { type: String, trim: true },
    member_name: { type: String, trim: true, unique: true, sparse: true },
    password: { type: String, required: true, minlength: 8, select: false },
    avatar: { type: String, trim: true },
    is_active: { type: Boolean, default: true },
    created_by: { type: String, trim: true, default: "System" },
    updated_by: { type: String, trim: true, default: "System" },
  },
  { ...collectionOptions, collection: "member" },
);

// A blank string represents a member without a workspace.
Object.assign(memberSchema.path("workspace_id"), {
  checkRequired: (value: unknown) => typeof value === "string",
});

memberSchema.index({ email: 1 }, { unique: true, sparse: true });
memberSchema.index({ app_name: 1, workspace_id: 1 });

export const Member: Model<MemberDocument> =
  (mongoose.models.IdentityMember as Model<MemberDocument>) ||
  mongoose.model<MemberDocument>("IdentityMember", memberSchema);
