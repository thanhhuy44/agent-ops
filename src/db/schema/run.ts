import { sql } from "drizzle-orm";
import {
  bigint,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { agents } from "./agent";
import { workspaces } from "./workspace";

export const runStatusEnum = pgEnum("run_status", [
  "running",
  "succeeded",
  "failed",
]);

export type RunStatus = (typeof runStatusEnum.enumValues)[number];

export const runs = pgTable(
  "runs",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    agentId: uuid("agent_id")
      .notNull()
      .references(() => agents.id, { onDelete: "cascade" }),
    externalId: text("external_id"),
    status: runStatusEnum("status").notNull().default("running"),
    input: jsonb("input").$type<unknown>().notNull(),
    output: jsonb("output").$type<unknown>(),
    error: text("error"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    costMicroUsd: bigint("cost_micro_usd", { mode: "number" })
      .notNull()
      .default(0),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("runs_agent_external_id_unique")
      .on(table.agentId, table.externalId)
      .where(sql`${table.externalId} is not null`),
    index("runs_workspace_started_idx").on(
      table.workspaceId,
      table.startedAt.desc(),
    ),
    index("runs_workspace_status_idx").on(table.workspaceId, table.status),
  ],
);
