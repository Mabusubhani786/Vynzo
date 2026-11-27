import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form.tsx";
import { MemberList } from "@/features/workspace/components/member-list.tsx";
import { listMembers, type Member } from "@/features/workspace/api.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/members")({
  component: MembersPage,
});

function MembersPage() {
  const { workspaceId } = Route.useParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listMembers(workspaceId)
      .then(setMembers)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Unable to load members"),
      )
      .finally(() => setLoading(false));
  }, [workspaceId]);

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
      <InviteMemberForm workspaceId={workspaceId} />
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <MemberList members={members} />
    </div>
  );
}
