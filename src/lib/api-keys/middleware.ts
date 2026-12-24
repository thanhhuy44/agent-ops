import { ORPCError, os } from "@orpc/server";
import { eq } from "drizzle-orm";

import { db } from "@/db";
import { agentKeys, agents } from "@/db/schema";
import { verifyApiKey } from "@/lib/api-keys/keys";

export interface IngestionContext {
  headers: Headers;
}

export interface IngestionAgent {
  id: string;
  workspaceId: string;
  name: string;
}

const invalidApiKey = (): ORPCError<"invalid_api_key", undefined> =>
  new ORPCError("invalid_api_key", {
    status: 401,
    message: "Invalid or missing API key",
  });

export const ingestionProcedure = os
  .$context<IngestionContext>()
  .use(async ({ context, next }) => {
    const authorization = context.headers.get("authorization");
    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw invalidApiKey();
    }
    const token = authorization.slice("Bearer ".length).trim();
    if (!token.startsWith("aok_") || token.length !== 47) {
      throw invalidApiKey();
    }

    const prefix = token.slice(0, 12);
    const candidates = await db
      .select({ key: agentKeys, agent: agents })
      .from(agentKeys)
      .innerJoin(agents, eq(agentKeys.agentId, agents.id))
      .where(eq(agentKeys.keyPrefix, prefix));

    const matched = candidates.find(
      (candidate) =>
        candidate.key.revokedAt === null &&
        verifyApiKey(token, candidate.key.keyHash),
    );

    if (!matched) {
      throw invalidApiKey();
    }

    await db
      .update(agentKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(agentKeys.id, matched.key.id));

    const agent: IngestionAgent = {
      id: matched.agent.id,
      workspaceId: matched.agent.workspaceId,
      name: matched.agent.name,
    };

    return next({
      context: {
        ...context,
        agent,
        keyId: matched.key.id,
      },
    });
  });
