import RestController from "@/helper/rest.controller.ts";
import { Team } from "@/schemas/collections/team.schema.ts";
import type { ITeam } from "@/schemas/types/team.types.ts";

class TeamController extends RestController<ITeam> {
  protected override readonly model = Team;

  constructor() {
    super({ tableName: "team", schema: "team", lookupID: "team_id" });
  }
}

export default new TeamController();
