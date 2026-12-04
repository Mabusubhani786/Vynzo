import { NoData } from "@/components/no-data.tsx";
import { Badge } from "@/components/ui/badge";
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableCaption,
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
    <div className="w-full min-w-0 rounded-xl border border-border bg-card">
      <Table>
        <TableCaption className="sr-only">Workspace members</TableCaption>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            {actions && <TableHead>Membership</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => (
            <TableRow key={member.member_id}>
              <TableCell className="min-w-32 whitespace-normal break-words font-medium">{member.name || member.member_id}</TableCell>
              <TableCell>{member.role_code}</TableCell>
              <TableCell><Badge variant={member.status === "active" ? "secondary" : "outline"} className="capitalize">{member.status}</Badge></TableCell>
              {actions && <TableCell>{actions(member)}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
