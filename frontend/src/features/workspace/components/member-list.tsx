import { NoData } from "@/components/no-data.tsx";
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Member } from "../api.ts";

export function MemberList({ members, actions }: { members: Member[]; actions?: (member: Member) => ReactNode }) {
  if (members.length === 0) {
    return <NoData text="No members yet. Invite someone to get started." />;
  }
  return (
    <div className="w-full overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            {actions && <TableHead>Membership</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.member_id}>
              <TableCell>{member.name || member.member_id}</TableCell>
              <TableCell>{member.role_code}</TableCell>
              <TableCell>{member.status}</TableCell>
              {actions && <TableCell>{actions(member)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
