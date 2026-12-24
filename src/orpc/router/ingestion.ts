import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { approvals, runEvents, runs } from "@/db/schema";
import { ingestionProcedure } from "@/lib/api-keys/middleware";
import { apiError } from "@/lib/api/errors";
import { assertJsonBytes } from "@/lib/api/limits";
import { sweepExpiredApprovals } from "@/lib/approvals/expiry";
import { writeAudit } from "@/lib/audit/write";
import { isUniqueViolation } from "@/lib/db/errors";
import { LIMITS } from "@/lib/limits";

const createRunBodySchema = z.object({
  externalId: z.string().min(1).max(LIMITS.externalId).optional(),
  input: z.unknown().refine((value) => value !== undefined && value !== null, {
    message: "input is required",
  }),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

const runCreatedOutputSchema = z.object({
  status: z.literal(201),
  body: z.object({
    id: z.string(),
    status: z.enum(["running", "succeeded", "failed"]),
    startedAt: z.string(),
    externalId: z.string().nullable(),
  }),
});

const runExistingOutputSchema = z.object({
  status: z.literal(200),
  body: z.object({
    id: z.string(),
    status: z.enum(["running", "succeeded", "failed"]),
    startedAt: z.string(),
    externalId: z.string().nullable(),
  }),
});

const createRun = ingestionProcedure
  .route({
    method: "POST",
    path: "/runs",
    inputStructure: "detailed",
    outputStructure: "detailed",
    successStatus: 201,
    summary: "Create a run",
  })
  .input(z.object({ body: createRunBodySchema }))
  .output(z.union([runCreatedOutputSchema, runExistingOutputSchema]))
  .handler(async ({ input, context }) => {
    const body = input.body;
    assertJsonBytes(body.input, LIMITS.runJsonBytes, "input");
    if (body.metadata) {
      assertJsonBytes(body.metadata, LIMITS.metadataBytes, "metadata");
    }

    const findExisting = async () => {
      if (!body.externalId) {
        return null;
      }
      const [existing] = await db
        .select()
        .from(runs)
        .where(
          and(
            eq(runs.agentId, context.agent.id),
            eq(runs.externalId, body.externalId),
          ),
        )
        .limit(1);
      return existing ?? null;
    };

    const existing = await findExisting();
    if (existing) {
      return {
        status: 200,
        body: {
          id: existing.id,
          status: existing.status,
          startedAt: existing.startedAt.toISOString(),
          externalId: existing.externalId,
        },
      };
    }

    try {
      const created = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(runs)
          .values({
            workspaceId: context.agent.workspaceId,
            agentId: context.agent.id,
            externalId: body.externalId ?? null,
            input: body.input,
            metadata: body.metadata ?? {},
          })
          .returning();
        if (!inserted) {
          throw apiError("internal_error", 500, "Failed to create run");
        }
        await writeAudit(tx, {
          workspaceId: context.agent.workspaceId,
          actorAgentId: context.agent.id,
          action: "run.created",
          targetType: "run",
          targetId: inserted.id,
          metadata: {
            externalId: inserted.externalId,
            agentId: context.agent.id,
          },
        });
        return inserted;
      });

      return {
        status: 201,
        body: {
          id: created.id,
          status: created.status,
          startedAt: created.startedAt.toISOString(),
          externalId: created.externalId,
        },
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const raced = await findExisting();
        if (raced) {
          return {
            status: 200,
            body: {
              id: raced.id,
              status: raced.status,
              startedAt: raced.startedAt.toISOString(),
              externalId: raced.externalId,
            },
          };
        }
      }
      throw error;
    }
  });

const appendEventBodySchema = z
  .object({
    type: z.enum(["message", "tool_call", "tool_result", "error"]),
    name: z.string().trim().max(LIMITS.name).optional(),
    payload: z.unknown().optional(),
  })
  .superRefine((value, ctx) => {
    if (
      (value.type === "tool_call" || value.type === "tool_result") &&
      (!value.name || value.name.length === 0)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "name is required for tool_call and tool_result events",
        path: ["name"],
      });
    }
  });

const appendEventOutputSchema = z.object({
  status: z.literal(201),
  body: z.object({
    id: z.string(),
    createdAt: z.string(),
  }),
});

const finishRunBodySchema = z
  .object({
    status: z.enum(["succeeded", "failed"]),
    output: z.unknown().optional(),
    error: z.string().max(LIMITS.error).optional(),
    usage: z
      .object({
        inputTokens: z.number().int().min(0).optional(),
        outputTokens: z.number().int().min(0).optional(),
        costMicroUsd: z.number().int().min(0).optional(),
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status === "failed" && value.output !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "output is only allowed when status is succeeded",
        path: ["output"],
      });
    }
    if (value.status === "succeeded" && value.error !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "error is only allowed when status is failed",
        path: ["error"],
      });
    }
  });

const finishRunOutputSchema = z.object({
  status: z.literal(200),
  body: z.object({
    id: z.string(),
    status: z.enum(["succeeded", "failed"]),
    finishedAt: z.string(),
  }),
});

const appendEvent = ingestionProcedure
  .route({
    method: "POST",
    path: "/runs/{runId}/events",
    inputStructure: "detailed",
    outputStructure: "detailed",
    successStatus: 201,
    summary: "Append a run event",
  })
  .input(
    z.object({
      params: z.object({ runId: z.string().uuid() }),
      body: appendEventBodySchema,
    }),
  )
  .output(appendEventOutputSchema)
  .handler(async ({ input, context }) => {
    const [run] = await db
      .select()
      .from(runs)
      .where(
        and(
          eq(runs.id, input.params.runId),
          eq(runs.agentId, context.agent.id),
        ),
      )
      .limit(1);

    if (!run) {
      throw apiError("not_found", 404, "Run not found");
    }
    if (run.status !== "running") {
      throw apiError("run_finished", 409, "Run is already finished");
    }

    const payload = input.body.payload ?? {};
    assertJsonBytes(payload, LIMITS.eventPayloadBytes, "payload");
    const name =
      input.body.name && input.body.name.length > 0 ? input.body.name : null;

    const [event] = await db
      .insert(runEvents)
      .values({
        runId: run.id,
        workspaceId: context.agent.workspaceId,
        type: input.body.type,
        name,
        payload,
      })
      .returning();
    if (!event) {
      throw apiError("internal_error", 500, "Failed to append event");
    }

    return {
      status: 201,
      body: { id: event.id, createdAt: event.createdAt.toISOString() },
    };
  });

const finishRun = ingestionProcedure
  .route({
    method: "POST",
    path: "/runs/{runId}/finish",
    inputStructure: "detailed",
    outputStructure: "detailed",
    successStatus: 200,
    summary: "Finish a run",
  })
  .input(
    z.object({
      params: z.object({ runId: z.string().uuid() }),
      body: finishRunBodySchema,
    }),
  )
  .output(finishRunOutputSchema)
  .handler(async ({ input, context }) => {
    const body = input.body;
    if (body.output !== undefined) {
      assertJsonBytes(body.output, LIMITS.runJsonBytes, "output");
    }

    const [run] = await db
      .select()
      .from(runs)
      .where(
        and(
          eq(runs.id, input.params.runId),
          eq(runs.agentId, context.agent.id),
        ),
      )
      .limit(1);

    if (!run) {
      throw apiError("not_found", 404, "Run not found");
    }

    if (run.status !== "running") {
      if (run.status === body.status) {
        return {
          status: 200,
          body: {
            id: run.id,
            status: run.status,
            finishedAt: (run.finishedAt ?? new Date()).toISOString(),
          },
        };
      }
      throw apiError(
        "run_already_finished",
        409,
        "Run is already finished with a different status",
      );
    }

    const finishedAt = new Date();
    const [updated] = await db
      .update(runs)
      .set({
        status: body.status,
        output: body.status === "succeeded" ? (body.output ?? null) : null,
        error: body.status === "failed" ? (body.error ?? null) : null,
        inputTokens: body.usage?.inputTokens ?? run.inputTokens,
        outputTokens: body.usage?.outputTokens ?? run.outputTokens,
        costMicroUsd: body.usage?.costMicroUsd ?? run.costMicroUsd,
        finishedAt,
      })
      .where(and(eq(runs.id, run.id), eq(runs.status, "running")))
      .returning();

    if (!updated) {
      const [latest] = await db
        .select()
        .from(runs)
        .where(eq(runs.id, run.id))
        .limit(1);
      if (latest && latest.status === body.status) {
        return {
          status: 200,
          body: {
            id: latest.id,
            status: body.status,
            finishedAt: (latest.finishedAt ?? finishedAt).toISOString(),
          },
        };
      }
      throw apiError(
        "run_already_finished",
        409,
        "Run is already finished with a different status",
      );
    }

    await writeAudit(db, {
      workspaceId: context.agent.workspaceId,
      actorAgentId: context.agent.id,
      action: "run.finished",
      targetType: "run",
      targetId: updated.id,
      metadata: { status: updated.status },
    });

    return {
      status: 200,
      body: {
        id: updated.id,
        status: body.status,
        finishedAt: finishedAt.toISOString(),
      },
    };
  });

const requestApprovalBodySchema = z.object({
  toolName: z.string().trim().min(1).max(LIMITS.name),
  arguments: z.unknown().optional(),
  summary: z.string().trim().max(LIMITS.description).optional(),
  expiresInSeconds: z.number().int().min(60).max(604800).default(86400),
});

const approvalCreatedOutputSchema = z.object({
  status: z.literal(201),
  body: z.object({
    id: z.string(),
    status: z.literal("pending"),
    expiresAt: z.string(),
  }),
});

const approvalPollOutputSchema = z.object({
  status: z.literal(200),
  body: z.object({
    id: z.string(),
    status: z.enum(["pending", "approved", "rejected", "expired"]),
    toolName: z.string(),
    decisionReason: z.string().nullable(),
    decidedAt: z.string().nullable(),
    expiresAt: z.string(),
  }),
});

const requestApproval = ingestionProcedure
  .route({
    method: "POST",
    path: "/runs/{runId}/approvals",
    inputStructure: "detailed",
    outputStructure: "detailed",
    successStatus: 201,
    summary: "Request human approval",
  })
  .input(
    z.object({
      params: z.object({ runId: z.string().uuid() }),
      body: requestApprovalBodySchema,
    }),
  )
  .output(approvalCreatedOutputSchema)
  .handler(async ({ input, context }) => {
    const [run] = await db
      .select()
      .from(runs)
      .where(
        and(
          eq(runs.id, input.params.runId),
          eq(runs.agentId, context.agent.id),
        ),
      )
      .limit(1);

    if (!run) {
      throw apiError("not_found", 404, "Run not found");
    }
    if (run.status !== "running") {
      throw apiError("run_finished", 409, "Run is already finished");
    }

    const args = input.body.arguments ?? {};
    assertJsonBytes(args, LIMITS.approvalArgumentsBytes, "arguments");
    const expiresAt = new Date(Date.now() + input.body.expiresInSeconds * 1000);
    const summary =
      input.body.summary && input.body.summary.length > 0
        ? input.body.summary
        : null;

    const [created] = await db
      .insert(approvals)
      .values({
        workspaceId: context.agent.workspaceId,
        runId: run.id,
        toolName: input.body.toolName,
        arguments: args,
        summary,
        status: "pending",
        expiresAt,
      })
      .returning();

    if (!created) {
      throw apiError("internal_error", 500, "Failed to create approval");
    }

    return {
      status: 201,
      body: {
        id: created.id,
        status: "pending",
        expiresAt: created.expiresAt.toISOString(),
      },
    };
  });

const pollApproval = ingestionProcedure
  .route({
    method: "GET",
    path: "/approvals/{approvalId}",
    inputStructure: "detailed",
    outputStructure: "detailed",
    successStatus: 200,
    summary: "Poll an approval",
  })
  .input(
    z.object({
      params: z.object({ approvalId: z.string().uuid() }),
    }),
  )
  .output(approvalPollOutputSchema)
  .handler(async ({ input, context }) => {
    const [owned] = await db
      .select({ id: approvals.id })
      .from(approvals)
      .innerJoin(runs, eq(approvals.runId, runs.id))
      .where(
        and(
          eq(approvals.id, input.params.approvalId),
          eq(runs.agentId, context.agent.id),
        ),
      )
      .limit(1);

    if (!owned) {
      throw apiError("not_found", 404, "Approval not found");
    }

    await sweepExpiredApprovals(context.agent.workspaceId);

    const [approval] = await db
      .select()
      .from(approvals)
      .where(eq(approvals.id, input.params.approvalId))
      .limit(1);

    if (!approval) {
      throw apiError("not_found", 404, "Approval not found");
    }

    return {
      status: 200,
      body: {
        id: approval.id,
        status: approval.status,
        toolName: approval.toolName,
        decisionReason: approval.decisionReason ?? null,
        decidedAt: approval.decidedAt ? approval.decidedAt.toISOString() : null,
        expiresAt: approval.expiresAt.toISOString(),
      },
    };
  });

export const ingestionRouter = {
  runs: {
    create: createRun,
    appendEvent,
    finish: finishRun,
  },
  approvals: {
    request: requestApproval,
    poll: pollApproval,
  },
};
