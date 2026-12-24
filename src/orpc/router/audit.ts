import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { auditLogs, user } from "@/db/schema";
import { requireWorkspaceAccess } from "@/lib/authz/workspace";
import { LIMITS } from "@/lib/limits";

import { protectedProcedure } from "../procedure";

export const auditRouter = {
  list: protectedProcedure
    .input(
      z.object({
        workspaceSlug: z.string().min(1).max(LIMITS.name),
        page: z.number().int().positive().default(1),
        limit: z.number().int().positive().max(LIMITS.pageMax).default(20),
        action: z.string().min(1).max(LIMITS.name).optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const access = await requireWorkspaceAccess(
        context.user.id,
        input.workspaceSlug,
      );
      const conditions: SQL[] = [
        eq(auditLogs.workspaceId, access.workspace.id),
      ];
      if (input.action) {
        conditions.push(eq(auditLogs.action, input.action));
      }
      const whereClause = and(...conditions);
      const offset = (input.page - 1) * input.limit;

      const [rows, [{ total }]] = await Promise.all([
        db
          .select({
            id: auditLogs.id,
            workspaceId: auditLogs.workspaceId,
            actorUserId: auditLogs.actorUserId,
            actorAgentId: auditLogs.actorAgentId,
            action: auditLogs.action,
            targetType: auditLogs.targetType,
            targetId: auditLogs.targetId,
            metadata: auditLogs.metadata,
            createdAt: auditLogs.createdAt,
            actorName: user.name,
            actorEmail: user.email,
          })
          .from(auditLogs)
          .leftJoin(user, eq(auditLogs.actorUserId, user.id))
          .where(whereClause)
          .orderBy(desc(auditLogs.createdAt))
          .limit(input.limit)
          .offset(offset),
        db.select({ total: count() }).from(auditLogs).where(whereClause),
      ]);

      return {
        data: rows,
        pagination: {
          page: input.page,
          limit: input.limit,
          total: Number(total),
        },
      };
    }),
};
