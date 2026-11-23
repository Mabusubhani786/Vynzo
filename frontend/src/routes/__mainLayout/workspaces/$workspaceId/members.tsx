import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form.tsx";
import { MemberList } from "@/features/workspace/components/member-list.tsx";
import { listMembers, type Member } from "@/features/workspace/api.ts";

export const Route = createFileRoute("/__mainLayout/workspaces/$workspaceId/members")({
  component: MembersPage,
});

function MembersPage() {
  const { workspaceId } = Route.useParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void listMembers(workspaceId).then(setMembers).catch((cause) =>
      setError(cause instanceof Error ? cause.message : "Unable to load members"),
    );
  }, [workspaceId]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="vynzo-section-title">Members</h2>
        <p className="vynzo-subtitle">Invite people and assign their role.</p>
      </div>
      <InviteMemberForm workspaceId={workspaceId} />
      {error ? <p role="alert" className="vynzo-error">{error}</p> : null}
      <MemberList members={members} />
    </div>
  );
}
