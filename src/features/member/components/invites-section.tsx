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
import { formatDateTime } from "@/lib/format";

import { type InviteItem, useMemberContext } from "../context";

export const InvitesSection = (): React.ReactNode => {
  const { invitesQuery, workspaceQuery, revokeInviteMutation } =
    useMemberContext();
  const { data: invites, isLoading, isError } = invitesQuery;
  const rows = invites ?? [];
  const role = workspaceQuery.data?.role;
  const canManage = role === "owner" || role === "admin";

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">
          Pending invites
        </h2>
        <p className="text-sm text-muted-foreground">
          Invite links are single-use and expire after 7 days. The raw link is
          only shown once when created.
        </p>
      </div>
      {isError ? (
        <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-sm text-destructive">
          Failed to load invites.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Created by</TableHead>
                <TableHead>Created</TableHead>
                {canManage ? (
                  <TableHead className="text-right">Actions</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canManage ? 5 : 4}
                    className="h-24 text-center text-muted-foreground"
                  >
                    Loading invites...
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={canManage ? 5 : 4}
                    className="h-24 text-center text-muted-foreground"
                  >
                    No pending invites.
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((invite: InviteItem) => (
                  <TableRow key={invite.id}>
                    <TableCell className="capitalize">{invite.role}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2 text-sm tabular-nums">
                        {formatDateTime(invite.expiresAt)}
                        {invite.expired ? (
                          <Badge variant="secondary">Expired</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{invite.creatorName}</p>
                      <p className="break-all text-xs text-muted-foreground">
                        {invite.creatorEmail}
                      </p>
                    </TableCell>
                    <TableCell className="text-sm tabular-nums text-muted-foreground">
                      {formatDateTime(invite.createdAt)}
                    </TableCell>
                    {canManage ? (
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:bg-destructive/10"
                          disabled={revokeInviteMutation.isPending}
                          onClick={() =>
                            revokeInviteMutation.mutate({ inviteId: invite.id })
                          }
                        >
                          Revoke
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
};
