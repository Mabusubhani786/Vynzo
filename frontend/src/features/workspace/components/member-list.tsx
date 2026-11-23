import type { Member } from "../api.ts";

export function MemberList({ members }: { members: Member[] }) {
  if (members.length === 0) {
    return <p className="vynzo-empty">No members yet. Invite someone to get started.</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      {members.map((member) => (
        <div key={member.user_id} className="vynzo-row">
          <span className="font-mono text-xs">{member.user_id}</span>
          <span className="vynzo-badge">{member.role_code}</span>
        </div>
      ))}
    </div>
  );
}
