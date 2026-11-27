import mongoose, { type Model } from "mongoose";

export interface IInvitation {
  app_name: string;
  invitation_id: string;
  workspace_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_code: string;
  token_hash: string;
  temp_password_hash: string;
  invited_by_name: string;
  expires_at: Date;
  revoked_at?: Date | null;
  accepted_at?: Date | null;
  invited_by: string;
  created_date?: Date;
  updated_date?: Date;
}

const schema = new mongoose.Schema<IInvitation>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    invitation_id: { type: String, required: true, trim: true },
    workspace_id: { type: String, required: true, trim: true },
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
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "invitation",
    versionKey: false,
  },
);

schema.index({ app_name: 1, workspace_id: 1, email: 1 });
schema.index({ invitation_id: 1 }, { unique: true });

const Invitation: Model<IInvitation> =
  (mongoose.models.Invitation as Model<IInvitation>) ||
  mongoose.model<IInvitation>("Invitation", schema);

export default Invitation;
