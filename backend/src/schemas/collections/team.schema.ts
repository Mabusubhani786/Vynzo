import mongoose, { type Model } from "mongoose";
import type { ITeam, TeamRecord } from "@/schemas/types/team.types.ts";
import { collectionOptions } from "./collection-options.ts";

export const teamSchema = new mongoose.Schema<ITeam>(
  {
    team_id: { type: String, required: true },
    app_name: { type: String, default: "vynzo" },
    workspace_id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    member_ids: { type: [{ user_id: String, role: String }], default: [] },
  },
  { ...collectionOptions, collection: "team" },
);

teamSchema.index({ app_name: 1, team_id: 1 }, { unique: true });
teamSchema.index({ workspace_id: 1, status: 1 });

export const Team: Model<ITeam> =
  (mongoose.models.Team as Model<ITeam>) || mongoose.model<ITeam>("Team", teamSchema);

const team = (doc: Record<string, unknown>): TeamRecord => doc as unknown as TeamRecord;

export const createTeam = async (
  input: Omit<TeamRecord, "status" | "member_ids">,
): Promise<TeamRecord> => {
  const doc = await Team.create({ ...input, status: "active", member_ids: [] });
  return team(doc.toObject() as Record<string, unknown>);
};

export const findTeam = async (team_id: string): Promise<TeamRecord | null> => {
  const doc = await Team.findOne({ team_id }).lean().exec();
  return doc ? team(doc as Record<string, unknown>) : null;
};

export const listTeams = async (workspace_id: string): Promise<TeamRecord[]> => {
  const docs = await Team.find({ workspace_id, status: "active" }).lean().exec();
  return docs.map((doc) => team(doc as Record<string, unknown>));
};

export const updateTeam = async (
  team_id: string,
  patch: Partial<Pick<TeamRecord, "name" | "description" | "status">>,
): Promise<TeamRecord | null> => {
  const doc = await Team.findOneAndUpdate({ team_id }, { $set: patch }, { new: true, lean: true }).exec();
  return doc ? team(doc as Record<string, unknown>) : null;
};

export const addTeamMember = async (
  team_id: string,
  user_id: string,
  role: "TEAM_LEAD" | "TEAM_MEMBER",
): Promise<void> => {
  await Team.updateOne(
    { team_id, "member_ids.user_id": user_id },
    { $set: { "member_ids.$.role": role } },
  ).exec();
  await Team.updateOne(
    { team_id, "member_ids.user_id": { $ne: user_id } },
    { $push: { member_ids: { user_id, role } } },
  ).exec();
};

export const removeTeamMember = async (team_id: string, user_id: string): Promise<void> => {
  await Team.updateOne({ team_id }, { $pull: { member_ids: { user_id } } }).exec();
};

export const listTeamMembers = async (team_id: string): Promise<TeamRecord["member_ids"]> => {
  const doc = await Team.findOne({ team_id }).lean().exec();
  return doc ? (doc.member_ids as TeamRecord["member_ids"]) : [];
};
