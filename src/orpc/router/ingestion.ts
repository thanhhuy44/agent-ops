import { and, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/db";
import { runs } from "@/db/schema";
import { ingestionProcedure } from "@/lib/api-keys/middleware";
import { apiError } from "@/lib/api/errors";
import { assertJsonBytes } from "@/lib/api/limits";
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

export const ingestionRouter = {
  runs: {
    create: createRun,
  },
};
