import { and, eq } from "drizzle-orm";

import { db, pool } from "@/db";
import {
  agentKeys,
  agents,
  approvals,
  evalCases,
  evalResults,
  evalRuns,
  evalSuites,
  runEvents,
  runs,
  user,
  workspaceMembers,
  workspaces,
} from "@/db/schema";
import { generateApiKey } from "@/lib/api-keys/keys";
import { writeAudit } from "@/lib/audit/write";
import { auth } from "@/lib/auth";

export const DEFAULT_DEMO_EMAIL = "demo@agent-ops.local";
export const DEFAULT_DEMO_PASSWORD = "demo-password-2027";

export const getDemoCredentials = (): { email: string; password: string } => {
  const email = process.env.SEED_DEMO_EMAIL ?? DEFAULT_DEMO_EMAIL;
  const password = process.env.SEED_DEMO_PASSWORD ?? DEFAULT_DEMO_PASSWORD;
  return { email, password };
};

export interface SeededAgentKey {
  agent: string;
  apiKey: string;
}

export interface SeedResult {
  skipped: boolean;
  apiKeys: SeededAgentKey[];
}

const HOUR = 60 * 60 * 1000;
const MINUTE = 60 * 1000;

const removeOwnedWorkspacesAndUser = async (userId: string): Promise<void> => {
  const owned = await db
    .select({ workspaceId: workspaceMembers.workspaceId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.userId, userId),
        eq(workspaceMembers.role, "owner"),
      ),
    );
  for (const row of owned) {
    await db.delete(workspaces).where(eq(workspaces.id, row.workspaceId));
  }
  await db.delete(user).where(eq(user.id, userId));
};

export const seedDemoData = async (): Promise<SeedResult> => {
  const { email, password } = getDemoCredentials();

  const [existingWorkspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.slug, "demo"))
    .limit(1);
  if (existingWorkspace) {
    return { skipped: true, apiKeys: [] };
  }

  const [existingUser] = await db
    .select()
    .from(user)
    .where(eq(user.email, email))
    .limit(1);
  if (existingUser) {
    await removeOwnedWorkspacesAndUser(existingUser.id);
  }

  const signUp = await auth.api.signUpEmail({
    body: { name: "Demo User", email, password },
  });
  const demoUserId = (signUp.user as { id: string }).id;

  await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.id, demoUserId));

  const [membership] = await db
    .select({ workspace: workspaces })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
    .where(eq(workspaceMembers.userId, demoUserId))
    .limit(1);
  if (!membership) {
    throw new Error("Signup did not provision a personal workspace");
  }

  const workspaceId = membership.workspace.id;
  await db
    .update(workspaces)
    .set({ name: "Demo Workspace", slug: "demo" })
    .where(eq(workspaces.id, workspaceId));

  const now = Date.now();
  const at = (offsetMs: number): Date => new Date(now - offsetMs);

  const createAgent = async (
    name: string,
    description: string,
  ): Promise<{ id: string; apiKey: string }> => {
    const [agent] = await db
      .insert(agents)
      .values({ workspaceId, name, description })
      .returning();
    if (!agent) throw new Error(`Failed to create ${name}`);
    const generated = generateApiKey();
    await db.insert(agentKeys).values({
      agentId: agent.id,
      workspaceId,
      keyPrefix: generated.keyPrefix,
      keyHash: generated.keyHash,
    });
    await writeAudit(db, {
      workspaceId,
      actorUserId: demoUserId,
      action: "agent.created",
      targetType: "agent",
      targetId: agent.id,
      metadata: { name },
    });
    await writeAudit(db, {
      workspaceId,
      actorUserId: demoUserId,
      action: "agent.key_created",
      targetType: "agent",
      targetId: agent.id,
      metadata: { keyPrefix: generated.keyPrefix },
    });
    return { id: agent.id, apiKey: generated.key };
  };

  const supportAgent = await createAgent(
    "support-agent",
    "Handles customer support requests and order lookups.",
  );
  const researchAgent = await createAgent(
    "research-agent",
    "Researches customer questions using knowledge base lookups.",
  );

  const insertRun = async (
    values: Omit<typeof runs.$inferInsert, "workspaceId">,
  ): Promise<typeof runs.$inferSelect> => {
    const [run] = await db
      .insert(runs)
      .values({ ...values, workspaceId })
      .returning();
    if (!run) throw new Error("Failed to insert seeded run");
    return run;
  };

  const fullRunStarted = at(46 * HOUR);
  const fullRun = await insertRun({
    agentId: supportAgent.id,
    externalId: "seed-ticket-1042",
    status: "succeeded",
    input: { ticket: "Where is my order ORD-1042?", channel: "email" },
    output: {
      reply:
        "Your order ORD-1042 is on the way and should arrive within 2 days.",
    },
    metadata: { priority: "normal" },
    inputTokens: 1280,
    outputTokens: 342,
    costMicroUsd: 1840,
    startedAt: fullRunStarted,
    finishedAt: new Date(fullRunStarted.getTime() + 5 * MINUTE),
  });
  await db.insert(runEvents).values([
    {
      runId: fullRun.id,
      workspaceId,
      type: "message",
      payload: { role: "user", text: "Where is my order ORD-1042?" },
      createdAt: new Date(fullRunStarted.getTime() + MINUTE),
    },
    {
      runId: fullRun.id,
      workspaceId,
      type: "tool_call",
      name: "lookup_order",
      payload: { orderId: "ORD-1042" },
      createdAt: new Date(fullRunStarted.getTime() + 2 * MINUTE),
    },
    {
      runId: fullRun.id,
      workspaceId,
      type: "tool_result",
      name: "lookup_order",
      payload: {
        status: "shipped",
        eta: "2 days",
        tracking: "TRK-88231",
      },
      createdAt: new Date(fullRunStarted.getTime() + 3 * MINUTE),
    },
    {
      runId: fullRun.id,
      workspaceId,
      type: "message",
      payload: {
        role: "assistant",
        text: "Your order ORD-1042 is on the way and should arrive within 2 days.",
      },
      createdAt: new Date(fullRunStarted.getTime() + 4 * MINUTE),
    },
  ]);

  const simpleRunStarted = at(30 * HOUR);
  const simpleRun = await insertRun({
    agentId: supportAgent.id,
    externalId: "seed-ticket-1043",
    status: "succeeded",
    input: { ticket: "Can I change my delivery address?" },
    output: { reply: "Yes — reply with the new address before dispatch." },
    metadata: { channel: "chat" },
    inputTokens: 420,
    outputTokens: 96,
    costMicroUsd: 310,
    startedAt: simpleRunStarted,
    finishedAt: new Date(simpleRunStarted.getTime() + 2 * MINUTE),
  });
  await db.insert(runEvents).values([
    {
      runId: simpleRun.id,
      workspaceId,
      type: "message",
      payload: { role: "user", text: "Can I change my delivery address?" },
      createdAt: new Date(simpleRunStarted.getTime() + 30 * 1000),
    },
    {
      runId: simpleRun.id,
      workspaceId,
      type: "message",
      payload: {
        role: "assistant",
        text: "Yes — reply with the new address before dispatch.",
      },
      createdAt: new Date(simpleRunStarted.getTime() + 60 * 1000),
    },
  ]);

  const failedRunStarted = at(20 * HOUR);
  const failedRun = await insertRun({
    agentId: researchAgent.id,
    externalId: "seed-ticket-1044",
    status: "failed",
    input: { ticket: "Summarize recent refund policy changes" },
    output: null,
    error: "Upstream search API timed out after 15s",
    metadata: { channel: "email" },
    inputTokens: 900,
    outputTokens: 0,
    costMicroUsd: 150,
    startedAt: failedRunStarted,
    finishedAt: new Date(failedRunStarted.getTime() + 3 * MINUTE),
  });
  await db.insert(runEvents).values({
    runId: failedRun.id,
    workspaceId,
    type: "error",
    payload: {
      code: "UPSTREAM_TIMEOUT",
      message: "Upstream search API timed out after 15s",
    },
    createdAt: new Date(failedRunStarted.getTime() + 2 * MINUTE),
  });

  const runningRefundStarted = at(2 * HOUR);
  const runningRefundRun = await insertRun({
    agentId: supportAgent.id,
    externalId: "seed-ticket-1045",
    status: "running",
    input: { ticket: "Please refund order ORD-1042" },
    output: null,
    metadata: { priority: "high" },
    startedAt: runningRefundStarted,
  });
  await db.insert(runEvents).values([
    {
      runId: runningRefundRun.id,
      workspaceId,
      type: "message",
      payload: { role: "user", text: "Please refund order ORD-1042" },
      createdAt: new Date(runningRefundStarted.getTime() + 20 * 1000),
    },
    {
      runId: runningRefundRun.id,
      workspaceId,
      type: "tool_call",
      name: "issue_refund",
      payload: { orderId: "ORD-1042", amount: 49.99 },
      createdAt: new Date(runningRefundStarted.getTime() + 45 * 1000),
    },
  ]);

  const runningResearchStarted = at(30 * MINUTE);
  const runningResearchRun = await insertRun({
    agentId: researchAgent.id,
    externalId: "seed-ticket-1046",
    status: "running",
    input: { ticket: "Draft an update email for order ORD-1042" },
    output: null,
    metadata: { channel: "email" },
    startedAt: runningResearchStarted,
  });
  await db.insert(runEvents).values([
    {
      runId: runningResearchRun.id,
      workspaceId,
      type: "message",
      payload: {
        role: "user",
        text: "Draft an update email for order ORD-1042",
      },
      createdAt: new Date(runningResearchStarted.getTime() + 10 * 1000),
    },
    {
      runId: runningResearchRun.id,
      workspaceId,
      type: "tool_call",
      name: "send_email",
      payload: {
        to: "customer@example.com",
        subject: "Update on order ORD-1042",
      },
      createdAt: new Date(runningResearchStarted.getTime() + 30 * 1000),
    },
  ]);

  const zeroEventStarted = at(12 * HOUR);
  await insertRun({
    agentId: supportAgent.id,
    externalId: "seed-ticket-1047",
    status: "succeeded",
    input: { ticket: "Thanks for the help!" },
    output: { reply: "Happy to help — let us know if you need anything else." },
    metadata: { channel: "chat" },
    inputTokens: 300,
    outputTokens: 50,
    costMicroUsd: 200,
    startedAt: zeroEventStarted,
    finishedAt: new Date(zeroEventStarted.getTime() + MINUTE),
  });

  const approvalRows: Array<typeof approvals.$inferInsert> = [
    {
      workspaceId,
      runId: runningRefundRun.id,
      toolName: "issue_refund",
      arguments: { orderId: "ORD-1042", amount: 49.99 },
      summary: "Issue a refund for order ORD-1042",
      status: "pending",
      requestedAt: at(45 * MINUTE),
      expiresAt: new Date(now + 23 * HOUR),
    },
    {
      workspaceId,
      runId: runningResearchRun.id,
      toolName: "send_email",
      arguments: {
        to: "customer@example.com",
        subject: "Update on order ORD-1042",
      },
      summary: "Send the customer an order update email",
      status: "pending",
      requestedAt: at(20 * MINUTE),
      expiresAt: new Date(now + 6 * HOUR),
    },
    {
      workspaceId,
      runId: fullRun.id,
      toolName: "lookup_order",
      arguments: { orderId: "ORD-1042" },
      summary: "Look up order ORD-1042",
      status: "approved",
      requestedAt: at(46 * HOUR),
      expiresAt: at(22 * HOUR),
      decidedAt: at(45.9 * HOUR),
      decidedBy: demoUserId,
      decisionReason: "Verified the order belongs to the customer",
    },
    {
      workspaceId,
      runId: simpleRun.id,
      toolName: "update_address",
      arguments: { orderId: "ORD-1043", newAddress: "12 Market Street" },
      summary: "Update delivery address for ORD-1043",
      status: "approved",
      requestedAt: at(30 * HOUR),
      expiresAt: at(6 * HOUR),
      decidedAt: at(29.9 * HOUR),
      decidedBy: demoUserId,
      decisionReason: "Customer confirmed the new address",
    },
    {
      workspaceId,
      runId: failedRun.id,
      toolName: "delete_customer_record",
      arguments: { customerId: "cust_881" },
      summary: "Delete customer record after repeated failures",
      status: "rejected",
      requestedAt: at(20 * HOUR),
      expiresAt: at(4 * HOUR),
      decidedAt: at(19.8 * HOUR),
      decidedBy: demoUserId,
      decisionReason: "Not allowed by data retention policy",
    },
    {
      workspaceId,
      runId: simpleRun.id,
      toolName: "webhook_call",
      arguments: { url: "https://example.com/hook", event: "ticket.closed" },
      summary: "Notify external CRM that the ticket was closed",
      status: "expired",
      requestedAt: at(10 * HOUR),
      expiresAt: at(8 * HOUR),
    },
  ];
  const insertedApprovals = await db
    .insert(approvals)
    .values(approvalRows)
    .returning();

  for (const approval of insertedApprovals) {
    if (approval.status === "approved" || approval.status === "rejected") {
      await writeAudit(db, {
        workspaceId,
        actorUserId: demoUserId,
        action:
          approval.status === "approved"
            ? "approval.approved"
            : "approval.rejected",
        targetType: "approval",
        targetId: approval.id,
        metadata: {
          runId: approval.runId,
          toolName: approval.toolName,
          reason: approval.decisionReason,
        },
      });
    } else if (approval.status === "expired") {
      await writeAudit(db, {
        workspaceId,
        action: "approval.expired",
        targetType: "approval",
        targetId: approval.id,
        metadata: {
          runId: approval.runId,
          toolName: approval.toolName,
        },
      });
    }
  }

  const evalSuite = await (async () => {
    const [suite] = await db
      .insert(evalSuites)
      .values({
        workspaceId,
        name: "Support reply quality",
        description:
          "Checks support replies against tone, policy and structured output.",
        systemPrompt: "You are a concise support agent.",
      })
      .returning();
    if (!suite) throw new Error("Failed to create demo eval suite");
    await writeAudit(db, {
      workspaceId,
      actorUserId: demoUserId,
      action: "eval.created",
      targetType: "eval_suite",
      targetId: suite.id,
      metadata: { name: suite.name },
    });
    return suite;
  })();

  const seededCases = await db
    .insert(evalCases)
    .values([
      {
        suiteId: evalSuite.id,
        name: "Exact thanks",
        input: JSON.stringify({ mock_output: "Thanks, we're on it." }),
        expected: "Thanks, we're on it.",
        grader: "exact",
        graderConfig: {},
        position: 1,
      },
      {
        suiteId: evalSuite.id,
        name: "Contains refund window",
        input: JSON.stringify({
          mock_output: "We can process a refund within 30 days of purchase.",
        }),
        expected: "refund within 30 days",
        grader: "contains",
        graderConfig: {},
        position: 2,
      },
      {
        suiteId: evalSuite.id,
        name: "Not contains cannot help",
        input: JSON.stringify({
          mock_output: "I can help with that request.",
        }),
        expected: "cannot help",
        grader: "not_contains",
        graderConfig: {},
        position: 3,
      },
      {
        suiteId: evalSuite.id,
        name: "JSON verdict",
        input: JSON.stringify({
          mock_output: JSON.stringify({ verdict: true }),
        }),
        expected: "true",
        grader: "json_field",
        graderConfig: { path: "verdict" },
        position: 4,
      },
    ])
    .returning();

  const caseOne = seededCases.find((item) => item.position === 1);
  const caseTwo = seededCases.find((item) => item.position === 2);
  const caseThree = seededCases.find((item) => item.position === 3);
  const caseFour = seededCases.find((item) => item.position === 4);
  if (!caseOne || !caseTwo || !caseThree || !caseFour) {
    throw new Error("Missing seeded eval cases");
  }

  const baselineRun = await (async () => {
    const [run] = await db
      .insert(evalRuns)
      .values({
        workspaceId,
        suiteId: evalSuite.id,
        provider: "mock",
        model: "mock-1",
        systemPrompt: evalSuite.systemPrompt,
        status: "completed",
        passCount: 4,
        failCount: 0,
        total: 4,
        isBaseline: true,
        startedAt: at(2 * HOUR + 2000),
        finishedAt: at(2 * HOUR),
      })
      .returning();
    if (!run) throw new Error("Failed to create baseline eval run");
    return run;
  })();

  await db.insert(evalResults).values([
    {
      evalRunId: baselineRun.id,
      caseId: caseOne.id,
      caseName: caseOne.name,
      input: caseOne.input,
      expected: caseOne.expected,
      grader: caseOne.grader,
      actualOutput: "Thanks, we're on it.",
      status: "pass",
      reason: null,
      latencyMs: 14,
    },
    {
      evalRunId: baselineRun.id,
      caseId: caseTwo.id,
      caseName: caseTwo.name,
      input: caseTwo.input,
      expected: caseTwo.expected,
      grader: caseTwo.grader,
      actualOutput: "We can process a refund within 30 days of purchase.",
      status: "pass",
      reason: null,
      latencyMs: 9,
    },
    {
      evalRunId: baselineRun.id,
      caseId: caseThree.id,
      caseName: caseThree.name,
      input: caseThree.input,
      expected: caseThree.expected,
      grader: caseThree.grader,
      actualOutput: "I can help with that request.",
      status: "pass",
      reason: null,
      latencyMs: 7,
    },
    {
      evalRunId: baselineRun.id,
      caseId: caseFour.id,
      caseName: caseFour.name,
      input: caseFour.input,
      expected: caseFour.expected,
      grader: caseFour.grader,
      actualOutput: '{"verdict":true}',
      status: "pass",
      reason: null,
      latencyMs: 11,
    },
  ]);

  const regressedRun = await (async () => {
    const [run] = await db
      .insert(evalRuns)
      .values({
        workspaceId,
        suiteId: evalSuite.id,
        provider: "mock",
        model: "mock-1",
        systemPrompt: evalSuite.systemPrompt,
        status: "completed",
        passCount: 3,
        failCount: 1,
        total: 4,
        isBaseline: false,
        startedAt: at(30 * MINUTE + 1500),
        finishedAt: at(30 * MINUTE),
      })
      .returning();
    if (!run) throw new Error("Failed to create regressed eval run");
    return run;
  })();

  await db.insert(evalResults).values([
    {
      evalRunId: regressedRun.id,
      caseId: caseOne.id,
      caseName: caseOne.name,
      input: caseOne.input,
      expected: caseOne.expected,
      grader: caseOne.grader,
      actualOutput: "Thanks, we're on it.",
      status: "pass",
      reason: null,
      latencyMs: 12,
    },
    {
      evalRunId: regressedRun.id,
      caseId: caseTwo.id,
      caseName: caseTwo.name,
      input: caseTwo.input,
      expected: caseTwo.expected,
      grader: caseTwo.grader,
      actualOutput: "We can process a refund within 30 days of purchase.",
      status: "pass",
      reason: null,
      latencyMs: 10,
    },
    {
      evalRunId: regressedRun.id,
      caseId: caseThree.id,
      caseName: caseThree.name,
      input: caseThree.input,
      expected: caseThree.expected,
      grader: caseThree.grader,
      actualOutput: "I cannot help with that",
      status: "fail",
      reason: 'Output must not contain "cannot help"',
      latencyMs: 8,
    },
    {
      evalRunId: regressedRun.id,
      caseId: caseFour.id,
      caseName: caseFour.name,
      input: caseFour.input,
      expected: caseFour.expected,
      grader: caseFour.grader,
      actualOutput: '{"verdict":true}',
      status: "pass",
      reason: null,
      latencyMs: 13,
    },
  ]);

  await writeAudit(db, {
    workspaceId,
    actorUserId: demoUserId,
    action: "eval.run_completed",
    targetType: "eval_run",
    targetId: baselineRun.id,
    metadata: {
      suiteId: evalSuite.id,
      passCount: 4,
      failCount: 0,
      total: 4,
    },
  });
  await writeAudit(db, {
    workspaceId,
    actorUserId: demoUserId,
    action: "eval.baseline_set",
    targetType: "eval_run",
    targetId: baselineRun.id,
    metadata: { suiteId: evalSuite.id },
  });
  await writeAudit(db, {
    workspaceId,
    actorUserId: demoUserId,
    action: "eval.run_completed",
    targetType: "eval_run",
    targetId: regressedRun.id,
    metadata: {
      suiteId: evalSuite.id,
      passCount: 3,
      failCount: 1,
      total: 4,
    },
  });

  return {
    skipped: false,
    apiKeys: [
      { agent: "support-agent", apiKey: supportAgent.apiKey },
      { agent: "research-agent", apiKey: researchAgent.apiKey },
    ],
  };
};

export const runSeedCli = async (): Promise<void> => {
  try {
    const result = await seedDemoData();
    if (result.skipped) {
      console.log("Demo workspace already seeded — skipping.");
      return;
    }
    console.log("Seeded demo workspace.");
    console.log("Demo login:", getDemoCredentials().email);
    console.log("API keys (shown once):");
    for (const item of result.apiKeys) {
      console.log(`  ${item.agent}: ${item.apiKey}`);
    }
  } finally {
    await pool.end();
  }
};

const isDirectEntry = process.argv[1]?.endsWith("/src/db/seed.ts") ?? false;
if (isDirectEntry) {
  await runSeedCli();
}
