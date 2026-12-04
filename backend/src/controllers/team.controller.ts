import RestController from "@/helper/rest.controller.ts";
import type { ClientSession } from "mongoose";
import { Team } from "@/schemas/collections/team.schema.ts";
import type { ITeam, TeamRecord } from "@/schemas/types/team.types.ts";

class TeamController extends RestController<ITeam> {
  protected override readonly model = Team;

  constructor() {
    super({ tableName: "team", schema: "team", lookupID: "team_id" });
  }

  private team(doc: Record<string, unknown>): TeamRecord {
    return doc as unknown as TeamRecord;
  }

  async createTeam(
    input: Omit<TeamRecord, "status" | "member_ids"> & Partial<Pick<TeamRecord, "member_ids">>,
    session: ClientSession,
  ): Promise<TeamRecord> {
    const doc = await new Team({ ...input, status: "active" }).save({ session });
    return this.team(doc.toObject() as Record<string, unknown>);
  }

  async findTeam(team_id: string, session?: ClientSession): Promise<TeamRecord | null> {
    const doc = await Team.findOne({ team_id }).session(session ?? null).lean().exec();
    return doc ? this.team(doc as Record<string, unknown>) : null;
  }

  async listTeams(workspace_id: string): Promise<TeamRecord[]> {
    const docs = await Team.find({ workspace_id, status: "active" }).sort({ name: 1, team_id: 1 }).lean().exec();
    return docs.map((doc) => this.team(doc as Record<string, unknown>));
  }

  async updateTeam(
    team_id: string,
    patch: Partial<Pick<TeamRecord, "name" | "description" | "status">>,
    session: ClientSession,
  ): Promise<TeamRecord | null> {
    const doc = await Team.findOneAndUpdate(
      { team_id, status: "active" },
      { $set: patch },
      { new: true, lean: true, session },
    ).exec();
    return doc ? this.team(doc as Record<string, unknown>) : null;
  }

  async addTeamMember(
    team_id: string,
    member_id: string,
    role: "TEAM_LEAD" | "TEAM_MEMBER",
    session: ClientSession,
  ): Promise<void> {
    await Team.updateOne(
      { team_id, "member_ids.member_id": member_id },
      { $set: { "member_ids.$.role": role } },
      { session },
    ).exec();
    await Team.updateOne(
      { team_id, "member_ids.member_id": { $ne: member_id } },
      { $push: { member_ids: { member_id, role } } },
      { session },
    ).exec();
  }

  async removeTeamMember(team_id: string, member_id: string, session: ClientSession): Promise<void> {
    await Team.updateOne({ team_id }, { $pull: { member_ids: { member_id } } }, { session }).exec();
  }

  async listTeamMembers(team_id: string): Promise<TeamRecord["member_ids"]> {
    const doc = await Team.findOne({ team_id }).lean().exec();
    return doc ? (doc.member_ids as TeamRecord["member_ids"]) : [];
  }
}

export default new TeamController();
