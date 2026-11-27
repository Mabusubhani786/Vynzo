import mongoose, { type Model } from "mongoose";

export interface IWorkspaceMembership {
  app_name: string;
  workspace_id: string;
  user_id: string;
  role_code: string;
  status: "active" | "removed";
  created_date?: Date;
  updated_date?: Date;
}

const schema = new mongoose.Schema<IWorkspaceMembership>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    workspace_id: { type: String, required: true, trim: true },
    user_id: { type: String, required: true, trim: true },
    role_code: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "removed"], default: "active" },
  },
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "workspace_membership",
    versionKey: false,
  },
);

schema.index({ app_name: 1, workspace_id: 1, user_id: 1 }, { unique: true });
schema.index({ workspace_id: 1, status: 1 });

const WorkspaceMembership: Model<IWorkspaceMembership> =
  (mongoose.models.WorkspaceMembership as Model<IWorkspaceMembership>) ||
  mongoose.model<IWorkspaceMembership>("WorkspaceMembership", schema);

export default WorkspaceMembership;
