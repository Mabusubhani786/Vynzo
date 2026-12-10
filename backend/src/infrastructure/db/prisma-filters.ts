import type { Prisma } from "@prisma/client";

export const activeMember = {
  OR: [{ is_active: true }, { is_active: null }, { is_active: { isSet: false } }],
} satisfies Prisma.MemberWhereInput;

export const nonDeletedTask = {
  OR: [{ deleted_at: null }, { deleted_at: { isSet: false } }],
} satisfies Prisma.TaskWhereInput;

export const pendingInvitation = {
  AND: [
    { OR: [{ accepted_at: null }, { accepted_at: { isSet: false } }] },
    { OR: [{ revoked_at: null }, { revoked_at: { isSet: false } }] },
  ],
} satisfies Prisma.InvitationWhereInput;
