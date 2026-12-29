import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { WorkspaceRole } from "@/db/schema";
import { formatDate } from "@/lib/format";

import { type MemberItem, useMemberContext } from "../context";

const roleLabel = (role: WorkspaceRole): string => {
  switch (role) {
    case "owner":
      return "Owner";
    case "admin":
      return "Admin";
    default:
      return "Member";
  }
};

const canRemove = (
  actorRole: WorkspaceRole | undefined,
  targetRole: WorkspaceRole,
): boolean => {
  if (actorRole === "owner") {
    return targetRole === "admin" || targetRole === "member";
  }
  if (actorRole === "admin") {
    return targetRole === "member";
  }
  return false;
};

export const MembersTable = (): React.ReactNode => {
  const { membersQuery, workspaceQuery, setSelectedMember, setAction } =
    useMemberContext();
  const { data, isLoading, isError } = membersQuery;
  const members = data ?? [];
  const actorRole = workspaceQuery.data?.role;

  if (isError) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load members.</p>
        <p className="mt-1 text-sm opacity-80">
          Please try refreshing the page.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Member</TableHead>
            <TableHead className="w-[120px]">Role</TableHead>
            <TableHead className="w-[150px]">Joined</TableHead>
            <TableHead className="w-[120px] text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && members.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="h-28 text-center text-muted-foreground"
              >
                Loading members...
              </TableCell>
            </TableRow>
          ) : members.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={4}
                className="h-28 text-center text-muted-foreground"
              >
                No members found.
              </TableCell>
            </TableRow>
          ) : (
            members.map((member: MemberItem) => (
              <TableRow key={member.userId}>
                <TableCell>
                  <p className="font-medium">{member.name}</p>
                  <p className="break-all text-xs text-muted-foreground">
                    {member.email}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge
                    variant={member.role === "owner" ? "default" : "outline"}
                  >
                    {roleLabel(member.role)}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm tabular-nums text-muted-foreground">
                  {formatDate(member.createdAt)}
                </TableCell>
                <TableCell className="text-right">
                  {canRemove(actorRole, member.role) ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      onClick={() => {
                        setSelectedMember(member);
                        setAction("remove");
                      }}
                    >
                      Remove
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
};
