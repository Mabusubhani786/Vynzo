import { ConfirmAction } from "@/features/project/components/confirm-action.tsx";
import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form.tsx";
import { MemberList } from "@/features/workspace/components/member-list.tsx";
import { readSession } from "@/lib/session-token.ts";
import {
  listInvitations,
  listInvitationRoles,
  listMembers,
  resendInvitation,
  revokeInvitation,
  changeMemberRole,
  removeMember,
} from "@/features/workspace/api.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/members")({
  loader: async ({ params: { workspaceId } }) => {
    const members = await listMembers(workspaceId);
    const role = members.find((member) => member.member_id === readSession()?.member_id)?.role_code;
    const canInvite = role === "OWNER" || role === "ADMIN";
    const [invitations, roles] = canInvite ? await Promise.all([
      listInvitations(workspaceId).catch(() => null),
      listInvitationRoles(workspaceId).catch(() => null),
    ]) : [[], []];
    return { members, invitations, roles, canInvite, isOwner: role === "OWNER" };
  },
  pendingComponent: () => <p role="status">Loading members…</p>,
  component: MembersPage,
});

function MembersPage() {
  const { workspaceId } = Route.useParams();
  const { members, invitations, roles, canInvite, isOwner } = Route.useLoaderData();
  const router = useRouter();
  const refresh = () => router.invalidate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await work();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update membership");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="members-title" className="flex flex-col gap-6">
      <PageHeading id="members-title" title="Members" />
      {canInvite && <InviteMemberForm workspaceId={workspaceId} roles={roles} onInvited={() => void refresh()} />}
      {error || invitations === null ? (
        <Alert variant="destructive">
          <AlertDescription>{error ?? "Unable to load invitations."}</AlertDescription>
        </Alert>
      ) : null}
      {invitations?.length ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Invitations</h3>
          {invitations.map((invitation) => (
            <Card key={invitation.invitation_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 flex-1 basis-52 flex-col gap-1">
                <p className="wrap-anywhere text-sm font-medium">{invitation.email}</p>
                <p className="text-xs text-muted-foreground">
                  {invitation.first_name} {invitation.last_name} · {invitation.role_code} · by {invitation.invited_by_name}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={invitation.status === "pending" ? "secondary" : "outline"}>
                  {invitation.status}
                </Badge>
                {(invitation.status === "pending" || invitation.status === "expired") ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void act(() => resendInvitation(workspaceId, invitation.invitation_id))}
                  >
                    Resend
                  </Button>
                ) : null}
                {invitation.status === "pending" ? (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => void act(() => revokeInvitation(workspaceId, invitation.invitation_id))}
                  >
                    Revoke
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      ) : null}
      <MemberList members={members} {...(canInvite && { actions: (member) => {
        if (member.role_code === "OWNER" || member.status !== "active" || (!isOwner && member.role_code === "ADMIN")) return null;
        return (
          <div className="flex flex-wrap items-center gap-2">
            {isOwner ? (
              <ConfirmAction
                label={member.role_code === "ADMIN" ? "Make member" : "Make admin"}
                detail={`Change workspace access for ${member.name || "this member"}?`}
                onConfirm={() => act(() => changeMemberRole(workspaceId, member.member_id, member.role_code === "ADMIN" ? "EMPLOYEE" : "ADMIN"))}
                disabled={busy}
              />
            ) : null}
            <ConfirmAction
              label="Remove member"
              detail={`Remove ${member.name || "this member"} from the workspace?`}
              onConfirm={() => act(() => removeMember(workspaceId, member.member_id))}
              disabled={busy}
            />
          </div>
        );
      } })} />
    </section>
  );
}
