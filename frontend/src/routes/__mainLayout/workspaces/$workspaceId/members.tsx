import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form.tsx";
import { MemberList } from "@/features/workspace/components/member-list.tsx";
import {
  listInvitations,
  listMembers,
  resendInvitation,
  revokeInvitation,
  type InvitationResult,
  type InvitationView,
  type Member,
} from "@/features/workspace/api.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/members")({
  component: MembersPage,
});

function MembersPage() {
  const { workspaceId } = Route.useParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<InvitationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [memberRows, invitationRows] = await Promise.all([
      listMembers(workspaceId),
      listInvitations(workspaceId),
    ]);
    setMembers(memberRows);
    setInvitations(invitationRows);
  }, [workspaceId]);

  useEffect(() => {
    void refresh()
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Unable to load members"),
      )
      .finally(() => setLoading(false));
  }, [refresh]);

  const act = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update invitation");
    }
  };

  if (loading) {
    return (
      <div role="status" className="flex min-h-full items-center justify-center text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="font-semibold tracking-tight">Member</h2>
      </div>
      <InviteMemberForm workspaceId={workspaceId} onInvited={(_result: InvitationResult) => void refresh()} />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {invitations.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Invitations</h3>
          {invitations.map((invitation) => (
            <Card key={invitation.invitation_id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">{invitation.email}</p>
                <p className="text-xs text-muted-foreground">
                  {invitation.first_name} {invitation.last_name} · {invitation.role_code} · by {invitation.invited_by_name}
                </p>
              </div>
              <div className="flex items-center gap-2">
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
      <MemberList members={members} />
    </div>
  );
}
