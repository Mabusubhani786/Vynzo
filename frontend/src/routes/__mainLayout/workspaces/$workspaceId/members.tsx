import { Skeleton } from "@/components/ui/skeleton";
import { MailPlus } from "lucide-react";
import { NoData } from "@/components/no-data";
import { RecordDialog } from "@/components/record-dialog";
import { PageToolbar } from "@/components/page-toolbar";
import { matchesSearch } from "@/lib/utils";
import { ConfirmAction } from "@/features/project/components/confirm-action.tsx";
import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  pendingComponent: () => <Skeleton className="h-48 w-full" role="status" aria-label="Loading members" />,
  component: MembersPage,
});

function MembersPage() {
  const { workspaceId } = Route.useParams();
  const { members, invitations, roles, canInvite, isOwner } = Route.useLoaderData();
  const router = useRouter();
  const refresh = () => router.invalidate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [query, setQuery] = useState("");
  const visibleMembers = members.filter((member) => matchesSearch(query, member.name, member.role_code, member.status));
  const visibleInvitations = invitations?.filter((invite) =>
    matchesSearch(query, invite.first_name, invite.last_name, invite.email, invite.role_code, invite.status));
  const noResults = visibleMembers.length === 0 && !visibleInvitations?.length;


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
    <section aria-labelledby="members-title" className="flex flex-1 flex-col gap-6">
      <PageToolbar
        search={{ label: "Search members and invitations", value: query, onChange: setQuery }} id="members-title" title="Members"
        action={canInvite && <RecordDialog open={inviting} onOpenChange={setInviting} title="Invite a member"
          description="Choose a role and send a workspace invitation."
          trigger={<Button aria-label="Invite a member" title="Invite a member"><MailPlus data-icon="inline-start" aria-hidden="true" /><span className="hidden sm:inline">Invite a member</span></Button>}
        >
          <InviteMemberForm workspaceId={workspaceId} roles={roles} onInvited={() => void refresh()} />
        </RecordDialog>}
      />

      {error || invitations === null ? (
        <Alert variant="destructive">
          <AlertDescription>{error ?? "Unable to load invitations."}</AlertDescription>
        </Alert>
      ) : null}
      {visibleInvitations?.length ? (
        <div className="flex flex-col gap-2">
          <h2 className="vynzo-section-heading">Invitations</h2>
          {visibleInvitations.map((invitation) => (
            <Card key={invitation.invitation_id} size="sm" className="flex-wrap items-center justify-between px-3">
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
      {noResults ? <NoData fill text={query.trim()
        ? "No members or invitations match your search."
        : "No workspace members yet."} /> : (
      <section aria-labelledby="workspace-member-list" className="flex min-w-0 flex-col gap-3">
        <h2 id="workspace-member-list" className="vynzo-section-heading">Workspace members</h2>
        {members.length > 0 && visibleMembers.length === 0 ? <NoData text="No members match your search." /> : (
        <MemberList members={visibleMembers} {...(canInvite && { actions: (member) => {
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
        )}
      </section>
      )}
    </section>
  );
}
