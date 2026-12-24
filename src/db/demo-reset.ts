import { and, eq } from "drizzle-orm";

import { db, pool } from "@/db";
import { user, workspaceMembers, workspaces } from "@/db/schema";
import { seedDemoData, type SeedResult } from "@/db/seed";

export const resetDemoData = async (): Promise<SeedResult> => {
  const rawEmail = process.env.SEED_DEMO_EMAIL;
  if (rawEmail !== undefined && rawEmail.trim() === "") {
    throw new Error(
      "Refusing to reset: SEED_DEMO_EMAIL is set but empty. Unset it to use the default demo account.",
    );
  }
  const email = rawEmail ?? "demo@agent-ops.local";

  const [existingUser] = await db
    .select()
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existingUser) {
    const owned = await db
      .select({ workspaceId: workspaceMembers.workspaceId })
      .from(workspaceMembers)
      .where(
        and(
          eq(workspaceMembers.userId, existingUser.id),
          eq(workspaceMembers.role, "owner"),
        ),
      );
    for (const membership of owned) {
      await db
        .delete(workspaces)
        .where(eq(workspaces.id, membership.workspaceId));
    }
    await db.delete(user).where(eq(user.id, existingUser.id));
  }

  return seedDemoData();
};

export const runResetCli = async (): Promise<void> => {
  try {
    const result = await resetDemoData();
    if (result.skipped) {
      console.log("Demo workspace exists after reset check — nothing to do.");
      return;
    }
    console.log("Demo workspace reset and reseeded.");
    console.log("API keys (shown once):");
    for (const item of result.apiKeys) {
      console.log(`  ${item.agent}: ${item.apiKey}`);
    }
  } finally {
    await pool.end();
  }
};

const isDirectEntry =
  process.argv[1]?.endsWith("/src/db/demo-reset.ts") ?? false;
if (isDirectEntry) {
  await runResetCli();
}
