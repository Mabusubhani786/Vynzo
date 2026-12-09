import mongoose, { type ClientSession } from "mongoose";
import RestController from "@/helper/rest.controller.ts";
import { Invitation } from "@/schemas/collections/invitation.schema.ts";
import { Member } from "@/schemas/collections/member.schema.ts";
import { AppError } from "@/shared/errors/index.ts";
import { recordWorkspaceActivity } from "@/shared/utils/workspace-activity.ts";
import type {
  IInvitation,
  InvitationRecord,
} from "@/schemas/types/invitation.types.ts";
import workspaceMembershipController from "./workspace_membership.controller.ts";

interface RawInvitation {
  invitation_id: string;
  workspace_id: string;
  email: string;
  first_name: string;
  last_name: string;
  role_code: string;
  token_hash: string;
  temp_password_hash: string;
  invited_by_name: string;
  expires_at: Date;
  revoked_at?: Date | null;
  accepted_at?: Date | null;
  invited_by: string;
  created_date?: Date;
}

class InvitationController extends RestController<IInvitation> {
  protected override readonly model = Invitation;

  constructor() {
    super({ tableName: "invitation", schema: "invitation", lookupID: "invitation_id" });
  }

  private toInvitation(doc: RawInvitation): InvitationRecord {
    return {
      invitation_id: doc.invitation_id,
      workspace_id: doc.workspace_id,
      email: doc.email,
      first_name: doc.first_name,
      last_name: doc.last_name,
      role_code: doc.role_code,
      token_hash: doc.token_hash,
      temp_password_hash: doc.temp_password_hash,
      invited_by_name: doc.invited_by_name,
      expires_at: doc.expires_at,
      revoked_at: doc.revoked_at ?? null,
      accepted_at: doc.accepted_at ?? null,
      invited_by: doc.invited_by,
      ...(doc.created_date ? { created_date: doc.created_date } : {}),
    };
  }

  private async withInvitationTransaction(
    work: (session: mongoose.ClientSession) => Promise<boolean>,
  ): Promise<boolean> {
    const session = await mongoose.startSession();
    try {
      let result = false;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }

  public async createInvitation(input: {
    invitation_id: string;
    workspace_id: string;
    email: string;
    first_name?: string;
    last_name?: string;
    role_code: string;
    token_hash: string;
    temp_password_hash?: string;
    invited_by_name?: string;
    expires_at: Date;
    invited_by: string;
  }, session?: mongoose.ClientSession): Promise<InvitationRecord> {
    const doc = await new Invitation(input).save(session ? { session } : {});
    return this.toInvitation(doc.toObject() as RawInvitation);
  }

  public async findActiveInvitationByEmail(
    workspace_id: string,
    email: string,
    session?: mongoose.ClientSession,
  ): Promise<InvitationRecord | null> {
    const query = Invitation.findOne({
      workspace_id,
      email: email.toLowerCase(),
      revoked_at: null,
      accepted_at: null,
    }).lean();
    if (session) query.session(session);
    const doc = await query.exec();
    return doc ? this.toInvitation(doc) : null;
  }

  public async findInvitationByTokenHash(
    token_hash: string,
  ): Promise<InvitationRecord | null> {
    const doc = await Invitation.findOne({ token_hash }).lean().exec();
    return doc ? this.toInvitation(doc) : null;
  }

  public async findInvitationById(
    invitation_id: string,
  ): Promise<InvitationRecord | null> {
    const doc = await Invitation.findOne({ invitation_id }).lean().exec();
    return doc ? this.toInvitation(doc) : null;
  }

  public async revokeInvitation(invitation_id: string, session: ClientSession): Promise<void> {
    const result = await Invitation.updateOne(
      { invitation_id, revoked_at: null, accepted_at: null },
      { $set: { revoked_at: new Date() } },
      { session },
    ).exec();
    if (!result.matchedCount) throw new AppError(409, "conflict", "Invitation is no longer available");
  }

  public async markInvitationAccepted(invitation_id: string): Promise<void> {
    await Invitation.updateOne(
      { invitation_id },
      { $set: { accepted_at: new Date() } },
    ).exec();
  }

  public async listInvitations(workspace_id: string): Promise<InvitationRecord[]> {
    const docs = await Invitation.find({ workspace_id }).lean().exec();
    return docs.map((doc) => this.toInvitation(doc as RawInvitation));
  }

  public async resendInvitation(input: {
    invitation_id: string;
    token_hash: string;
    temp_password_hash: string;
    expires_at: Date;
  }, session?: ClientSession): Promise<InvitationRecord | null> {
    const doc = await Invitation.findOneAndUpdate(
      { invitation_id: input.invitation_id, accepted_at: null, revoked_at: null },
      { $set: { token_hash: input.token_hash, temp_password_hash: input.temp_password_hash, expires_at: input.expires_at } },
      { returnDocument: "after", lean: true, session: session ?? null },
    ).exec();
    return doc ? this.toInvitation(doc as RawInvitation) : null;
  }

  public acceptInvitationAtomic(input: {
    invitation_id: string;
    token_hash: string;
    workspace_id: string;
    member_id: string;
    role_code: string;
  }): Promise<boolean> {
    return this.withInvitationTransaction(async (session) => {
      const accepted = await Invitation.updateOne(
        {
          invitation_id: input.invitation_id,
          token_hash: input.token_hash,
          accepted_at: null,
          revoked_at: null,
          expires_at: { $gt: new Date() },
        },
        { $set: { accepted_at: new Date() } },
        { session },
      ).exec();
      if (accepted.matchedCount !== 1) return false;
      await workspaceMembershipController.addMembershipInSession(session, input);
      await recordWorkspaceActivity(input.workspace_id, input.member_id, "invitation.accepted", input.invitation_id, session);
      return true;
    });
  }

  public activateInvitationAtomic(input: {
    invitation_id: string;
    token_hash: string;
    workspace_id: string;
    member_id: string;
    member_id_value: string;
    email: string;
    first_name: string;
    last_name: string;
    role_code: string;
    role_id: string;
    role_name: string;
    passwordHash: string;
  }): Promise<boolean> {
    return this.withInvitationTransaction(async (session) => {
      await Member.create(
        [
          {
            _id: new mongoose.Types.ObjectId(input.member_id),
            app_name: "vynzo",
            member_id: input.member_id_value,
            workspace_id: input.workspace_id,
            role_code: input.role_code,
            role_id: input.role_id,
            role_name: input.role_name,
            name: `${input.first_name} ${input.last_name}`.trim(),
            first_name: input.first_name,
            last_name: input.last_name,
            email: input.email,
            member_name: input.email,
            password: input.passwordHash,
            is_active: true,
            created_by: "Invitation",
            updated_by: "Invitation",
          },
        ],
        { session },
      );
      const accepted = await Invitation.updateOne(
        {
          invitation_id: input.invitation_id,
          token_hash: input.token_hash,
          accepted_at: null,
          revoked_at: null,
          expires_at: { $gt: new Date() },
        },
        { $set: { accepted_at: new Date() } },
        { session },
      ).exec();
      if (accepted.matchedCount !== 1) throw new AppError(409, "conflict", "Invitation is no longer available");
      await workspaceMembershipController.addMembershipInSession(session, input);
      await recordWorkspaceActivity(input.workspace_id, input.member_id_value, "invitation.accepted", input.invitation_id, session);
      return true;
    });
  }
}

export default new InvitationController();
