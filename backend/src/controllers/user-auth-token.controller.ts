import RestController from "@/helper/rest.controller.ts";
import { UserAuthToken } from "@/schemas/collections/user-auth-token.schema.ts";
import type { IUserAuthToken } from "@/schemas/types/user-auth-token.types.ts";

class UserAuthTokenController extends RestController<IUserAuthToken> {
  protected override readonly model = UserAuthToken;

  constructor() {
    super({
      tableName: "user_auth_token",
      schema: "user_auth_token",
      lookupID: "token_hash",
    });
  }
}

export default new UserAuthTokenController();
