import mongoose from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { Workspace } from "@/schemas/collections/workspace.schema.ts";
import { WorkspaceMembership } from "@/schemas/collections/workspace_membership.schema.ts";
import type {
  IWorkspaceMembership,
  MembershipRecord,
} from "@/schemas/types/workspace_membership.types.ts";
import identityController from "./identity.controller.ts";
import workspaceMemberController from "./workspace_member.controller.ts";

interface RawMembership {
  workspace_id: string;
  member_id: string;
  role_code: string;
  status: "active" | "removed";
}

class WorkspaceMembershipController extends RestController<IWorkspaceMembership> {
  protected override readonly model = WorkspaceMembership;

  constructor() {
    super({ tableName: "workspace_membership", schema: "workspace_membership", lookupID: "member_id" });
  }

  private toMembership(doc: RawMembership): MembershipRecord {
    return {
      workspace_id: doc.workspace_id,
      member_id: doc.member_id,
      role_code: doc.role_code,
      status: doc.status,
    };
  }

  public async addMembership(input: {
    workspace_id: string;
    member_id: string;
    role_code: string;
  }): Promise<void> {
    const memberId = await identityController.canonicalMemberId(input.member_id, undefined);
    const previous = await WorkspaceMembership.findOneAndUpdate(
      { workspace_id: input.workspace_id, member_id: memberId },
      { $set: { role_code: input.role_code, status: "active" } },
      { upsert: true, returnDocument: "before" },
    ).lean().exec();
    if (previous?.status !== "active") {
      await Workspace.updateOne(
        { workspace_id: input.workspace_id },
        { $inc: { total_members: 1 } },
      ).exec();
    }
    await workspaceMemberController.syncWorkspaceMember({
      workspace_id: input.workspace_id,
      member_id: memberId,
      role_code: input.role_code,
    });
  }

  public async listMembers(workspace_id: string): Promise<MembershipRecord[]> {
    const docs = await WorkspaceMembership.find({ workspace_id, status: "active" }).lean().exec();
    return docs.map((doc) => this.toMembership(doc));
  }

  public async hasActiveMembership(
    workspace_id: string,
    member_id: string,
  ): Promise<boolean> {
    return Boolean(
      await WorkspaceMembership.exists({ workspace_id, member_id, status: "active" }),
    );
  }

  public async addMembershipInSession(
    session: mongoose.ClientSession,
    input: { workspace_id: string; member_id: string; role_code: string },
  ): Promise<void> {
    const memberId = await identityController.canonicalMemberId(input.member_id, session);
    const previous = await WorkspaceMembership.findOneAndUpdate(
      { workspace_id: input.workspace_id, member_id: memberId },
      { $set: { role_code: input.role_code, status: "active" } },
      { upsert: true, returnDocument: "before", session },
    ).lean().exec();
    if (previous?.status !== "active") {
      await Workspace.updateOne(
        { workspace_id: input.workspace_id },
        { $inc: { total_members: 1 } },
        { session },
      ).exec();
    }
    await workspaceMemberController.syncWorkspaceMember(
      {
        workspace_id: input.workspace_id,
        member_id: memberId,
        role_code: input.role_code,
      },
      session,
    );
  }
}

export default new WorkspaceMembershipController();
