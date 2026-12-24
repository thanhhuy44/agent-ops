import { ORPCError } from "@orpc/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { workspaceMembers, workspaces } from "@/db/schema";
import { writeAudit } from "@/lib/audit/write";
import {
  canManageWorkspace,
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/authz/workspace";
import { LIMITS } from "@/lib/limits";
import { createWorkspaceForUser } from "@/lib/workspace/provision";

import { protectedProcedure } from "../procedure";

const workspaceNameSchema = z.string().trim().min(1).max(LIMITS.name);
const workspaceSlugSchema = z.string().min(1).max(LIMITS.name);

export const workspaceRouter = {
  listMine: protectedProcedure.handler(async ({ context }) => {
    const rows = await db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        createdAt: workspaces.createdAt,
        role: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(eq(workspaceMembers.userId, context.user.id))
      .orderBy(asc(workspaces.createdAt));

    return rows;
  }),

  getBySlug: protectedProcedure
    .input(z.object({ slug: workspaceSlugSchema }))
    .handler(async ({ input, context }) => {
      const { workspace, role } = await requireWorkspaceAccess(
        context.user.id,
        input.slug,
      );
      return { ...workspace, role };
    }),

  create: protectedProcedure
    .input(z.object({ name: workspaceNameSchema }))
    .handler(async ({ input, context }) => {
      return createWorkspaceForUser({
        userId: context.user.id,
        name: input.name,
      });
    }),

  rename: protectedProcedure
    .input(
      z.object({
        workspaceSlug: workspaceSlugSchema,
        name: workspaceNameSchema,
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceRole(
        context.user.id,
        input.workspaceSlug,
        canManageWorkspace,
      );
      const [updated] = await db
        .update(workspaces)
        .set({ name: input.name })
        .where(eq(workspaces.id, access.workspace.id))
        .returning();
      if (!updated) {
        throw new ORPCError("NOT_FOUND", { message: "Workspace not found" });
      }
      await writeAudit(db, {
        workspaceId: updated.id,
        actorUserId: context.user.id,
        action: "workspace.renamed",
        targetType: "workspace",
        targetId: updated.id,
        metadata: { from: access.workspace.name, to: updated.name },
      });
      return updated;
    }),
};
