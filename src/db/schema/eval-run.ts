import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { evalSuites } from "./eval-suite";
import { workspaces } from "./workspace";

export const evalRunStatusEnum = pgEnum("eval_run_status", [
  "running",
  "completed",
  "failed",
]);

export type EvalRunStatus = (typeof evalRunStatusEnum.enumValues)[number];

export const evalRuns = pgTable(
  "eval_runs",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    suiteId: uuid("suite_id")
      .notNull()
      .references(() => evalSuites.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    model: text("model"),
    systemPrompt: text("system_prompt").notNull(),
    status: evalRunStatusEnum("status").notNull().default("running"),
    passCount: integer("pass_count").notNull().default(0),
    failCount: integer("fail_count").notNull().default(0),
    total: integer("total").notNull().default(0),
    isBaseline: boolean("is_baseline").notNull().default(false),
    error: text("error"),
    startedAt: timestamp("started_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("eval_runs_suite_baseline_unique")
      .on(table.suiteId)
      .where(sql`${table.isBaseline} = true`),
    uniqueIndex("eval_runs_workspace_running_unique")
      .on(table.workspaceId)
      .where(sql`${table.status} = 'running'`),
    index("eval_runs_suite_started_idx").on(
      table.suiteId,
      table.startedAt.desc(),
    ),
    index("eval_runs_workspace_started_idx").on(
      table.workspaceId,
      table.startedAt.desc(),
    ),
  ],
);
