import mongoose, { type Model } from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMember } from "@/schemas/collections/workspace-member.schema.ts";
import type { IWorkspaceMember } from "@/schemas/types/workspace-member.types.ts";
import identityController from "./identity.controller.ts";

type Session = mongoose.ClientSession | undefined;

class WorkspaceMemberController extends RestController<IWorkspaceMember> {
  protected override readonly model = WorkspaceMember;

  constructor() {
    super({
      tableName: "workspace_member",
      schema: "workspace_member",
      lookupID: "member_id",
    });
  }

  private async upsert<T>(
    model: Model<T>,
    filter: Record<string, unknown>,
    value: Record<string, unknown>,
    session: Session,
  ): Promise<void> {
    const options = session ? { upsert: true, session } : { upsert: true };
    await model.updateOne(filter as never, { $set: value } as never, options as never).exec();
  }

  public async syncWorkspaceMember(
    input: { workspace_id: string; member_id: string; role_code: string },
    session: Session = undefined,
  ): Promise<void> {
    let workspaceQuery = Workspace.findOne({ workspace_id: input.workspace_id }).select("name").lean();
    if (session) workspaceQuery = workspaceQuery.session(session);
    const workspace = await workspaceQuery.exec();
    if (!workspace) return;
    const member = (
      await identityController.resolveMembers([input.member_id], session)
    ).get(input.member_id);
    if (!member) return;
    await this.upsert(
      WorkspaceMember,
      { workspace_id: input.workspace_id, member_id: member.id },
      {
        workspace_id: input.workspace_id,
        workspace_name: workspace.name,
        member_id: member.id,
        member_name: member.name,
        role_code: input.role_code,
      },
      session,
    );
  }

  public listWorkspacesForMember(memberId: string) {
    return WorkspaceMember.find({ member_id: memberId }).lean().exec() as Promise<
      Array<Record<string, unknown>>
    >;
  }
}

export default new WorkspaceMemberController();
