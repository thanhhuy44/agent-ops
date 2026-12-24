import { ORPCError } from "@orpc/server";
import { and, eq } from "drizzle-orm";

import { db } from "@/db";
import { workspaceMembers, type WorkspaceRole, workspaces } from "@/db/schema";

export type { WorkspaceRole };

export const canManageWorkspace = (role: WorkspaceRole): boolean =>
  role === "owner" || role === "admin";

export const canManageMembers = (role: WorkspaceRole): boolean =>
  role === "owner" || role === "admin";

export const canManageAgents = (role: WorkspaceRole): boolean =>
  role === "owner" || role === "admin";

export const canManageEvals = (role: WorkspaceRole): boolean =>
  role === "owner" || role === "admin";

export const canDecideApprovals = (_role: WorkspaceRole): boolean => true;

export const canRemoveMember = (
  actorRole: WorkspaceRole,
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

export interface WorkspaceAccess {
  workspace: typeof workspaces.$inferSelect;
  role: WorkspaceRole;
}

export const requireWorkspaceAccess = async (
  userId: string,
  workspaceSlug: string,
): Promise<WorkspaceAccess> => {
  const [row] = await db
    .select({ workspace: workspaces, role: workspaceMembers.role })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        eq(workspaces.slug, workspaceSlug),
      ),
    )
    .limit(1);

  if (!row) {
    throw new ORPCError("NOT_FOUND", { message: "Workspace not found" });
  }

  return row;
};

export const requireWorkspaceRole = async (
  userId: string,
  workspaceSlug: string,
  predicate: (role: WorkspaceRole) => boolean,
): Promise<WorkspaceAccess> => {
  const access = await requireWorkspaceAccess(userId, workspaceSlug);
  if (!predicate(access.role)) {
    throw new ORPCError("FORBIDDEN", {
      message: "You do not have permission to perform this action",
    });
  }
  return access;
};
