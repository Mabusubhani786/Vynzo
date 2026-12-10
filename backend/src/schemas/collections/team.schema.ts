import mongoose, { type Model } from "mongoose";
import type { ITeam } from "@/schemas/types/team.types.ts";
import { collectionOptions } from "./collection_options.ts";

export const teamSchema = new mongoose.Schema<ITeam>(
  {
    team_id: { type: String, required: true },
    app_name: { type: String, default: "vynzo" },
    workspace_id: { type: String, required: true },
    project_id: { type: String },
    name: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    member_ids: { type: [{ member_id: String, role: String }], default: [] },
    association_revision: { type: Number, default: 0 },
  },
  { ...collectionOptions, collection: "team" },
);

teamSchema.index({ app_name: 1, team_id: 1 }, { unique: true });
teamSchema.index({ workspace_id: 1, status: 1 });

export const Team: Model<ITeam> =
  (mongoose.models.Team as Model<ITeam>) || mongoose.model<ITeam>("Team", teamSchema);
