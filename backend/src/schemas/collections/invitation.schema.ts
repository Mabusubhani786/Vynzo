import mongoose, { type Model } from "mongoose";
import type { IInvitation } from "@/schemas/types/invitation.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const invitationSchema = new mongoose.Schema<IInvitation>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    invitation_id: { type: String, required: true, trim: true },
    workspace_id: { type: String, required: true, trim: true },
    project_id: { type: String },
    team_id: { type: String },
    invited_member_id: { type: String },
    email: { type: String, required: true, trim: true, lowercase: true },
    first_name: { type: String, required: true, trim: true },
    last_name: { type: String, required: true, trim: true },
    role_code: { type: String, required: true, trim: true },
    token_hash: { type: String, required: true, unique: true },
    temp_password_hash: { type: String, required: true },
    invited_by_name: { type: String, required: true, trim: true },
    expires_at: { type: Date, required: true },
    revoked_at: { type: Date, default: null },
    accepted_at: { type: Date, default: null },
    invited_by: { type: String, required: true, trim: true },
  },
  { ...collectionOptions, collection: "invitation" },
);

invitationSchema.index({ app_name: 1, workspace_id: 1, email: 1 });
invitationSchema.index({ invitation_id: 1 }, { unique: true });

export const Invitation: Model<IInvitation> =
  (mongoose.models.Invitation as Model<IInvitation>) ||
  mongoose.model<IInvitation>("Invitation", invitationSchema);
