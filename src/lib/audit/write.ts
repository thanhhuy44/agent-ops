import type { db } from "@/db";
import { auditLogs } from "@/db/schema";

export interface AuditEntryInput {
  workspaceId: string;
  actorUserId?: string | null;
  actorAgentId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}

export type AuditExecutor = Pick<typeof db, "insert">;

export const writeAudit = async (
  executor: AuditExecutor,
  entry: AuditEntryInput,
): Promise<void> => {
  await executor.insert(auditLogs).values({
    workspaceId: entry.workspaceId,
    actorUserId: entry.actorUserId ?? null,
    actorAgentId: entry.actorAgentId ?? null,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId ?? null,
    metadata: entry.metadata ?? {},
  });
};
