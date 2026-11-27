import RestController from "@/helper/rest.controller.ts";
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
    input: Omit<TeamRecord, "status" | "member_ids">,
  ): Promise<TeamRecord> {
    const doc = await Team.create({ ...input, status: "active", member_ids: [] });
    return this.team(doc.toObject() as Record<string, unknown>);
  }

  async findTeam(team_id: string): Promise<TeamRecord | null> {
    const doc = await Team.findOne({ team_id }).lean().exec();
    return doc ? this.team(doc as Record<string, unknown>) : null;
  }

  async listTeams(workspace_id: string): Promise<TeamRecord[]> {
    const docs = await Team.find({ workspace_id, status: "active" }).lean().exec();
    return docs.map((doc) => this.team(doc as Record<string, unknown>));
  }

  async updateTeam(
    team_id: string,
    patch: Partial<Pick<TeamRecord, "name" | "description" | "status">>,
  ): Promise<TeamRecord | null> {
    const doc = await Team.findOneAndUpdate(
      { team_id },
      { $set: patch },
      { new: true, lean: true },
    ).exec();
    return doc ? this.team(doc as Record<string, unknown>) : null;
  }

  async addTeamMember(
    team_id: string,
    user_id: string,
    role: "TEAM_LEAD" | "TEAM_MEMBER",
  ): Promise<void> {
    await Team.updateOne(
      { team_id, "member_ids.user_id": user_id },
      { $set: { "member_ids.$.role": role } },
    ).exec();
    await Team.updateOne(
      { team_id, "member_ids.user_id": { $ne: user_id } },
      { $push: { member_ids: { user_id, role } } },
    ).exec();
  }

  async removeTeamMember(team_id: string, user_id: string): Promise<void> {
    await Team.updateOne({ team_id }, { $pull: { member_ids: { user_id } } }).exec();
  }

  async listTeamMembers(team_id: string): Promise<TeamRecord["member_ids"]> {
    const doc = await Team.findOne({ team_id }).lean().exec();
    return doc ? (doc.member_ids as TeamRecord["member_ids"]) : [];
  }
}

export default new TeamController();
