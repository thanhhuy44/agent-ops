import { and, eq, lte } from "drizzle-orm";

import { db } from "@/db";
import { approvals, auditLogs } from "@/db/schema";

export const sweepExpiredApprovals = async (
  workspaceId: string,
): Promise<number> => {
  return db.transaction(async (tx) => {
    const now = new Date();
    const expired = await tx
      .update(approvals)
      .set({ status: "expired" })
      .where(
        and(
          eq(approvals.workspaceId, workspaceId),
          eq(approvals.status, "pending"),
          lte(approvals.expiresAt, now),
        ),
      )
      .returning({
        id: approvals.id,
        runId: approvals.runId,
        toolName: approvals.toolName,
        expiresAt: approvals.expiresAt,
      });

    if (expired.length === 0) {
      return 0;
    }

    await tx.insert(auditLogs).values(
      expired.map((row) => ({
        workspaceId,
        actorUserId: null,
        actorAgentId: null,
        action: "approval.expired",
        targetType: "approval",
        targetId: row.id,
        metadata: {
          runId: row.runId,
          toolName: row.toolName,
          expiresAt: row.expiresAt.toISOString(),
        },
      })),
    );

    return expired.length;
  });
};
