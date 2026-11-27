import mongoose, { type Model } from "mongoose";

export interface IWorkspace {
  app_name: string;
  workspace_id: string;
  name: string;
  owner_user_id: string;
  status: "active" | "archived";
  description?: string;
  workspace_members_ids: Array<{
    user_id: string;
    role_code: string;
    status: "active" | "removed";
    joined_date: string;
  }>;
  project_ids: string[];
  created_date?: Date;
  updated_date?: Date;
}

const workspaceSchema = new mongoose.Schema<IWorkspace>(
  {
    app_name: { type: String, required: true, trim: true, default: "vynzo" },
    workspace_id: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    owner_user_id: { type: String, required: true, trim: true },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    description: { type: String, trim: true },
    workspace_members_ids: {
      type: [
        {
          user_id: { type: String, required: true },
          role_code: { type: String, required: true },
          status: { type: String, enum: ["active", "removed"], default: "active" },
          joined_date: { type: String, default: () => new Date().toISOString() },
        },
      ],
      default: [],
    },
    project_ids: { type: [String], default: [] },
  },
  {
    timestamps: { createdAt: "created_date", updatedAt: "updated_date" },
    collection: "workspace",
    versionKey: false,
  },
);

workspaceSchema.index({ app_name: 1, workspace_id: 1 }, { unique: true });
workspaceSchema.index({ app_name: 1, owner_user_id: 1 });

const Workspace: Model<IWorkspace> =
  (mongoose.models.IdentityWorkspace as Model<IWorkspace>) ||
  mongoose.model<IWorkspace>("IdentityWorkspace", workspaceSchema);

export default Workspace;
