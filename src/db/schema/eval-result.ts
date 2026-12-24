import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  uuid,
} from "drizzle-orm/pg-core";

import { evalCases, evalGraderEnum } from "./eval-case";
import { evalRuns } from "./eval-run";

export const evalResultStatusEnum = pgEnum("eval_result_status", [
  "pass",
  "fail",
]);

export type EvalResultStatus = (typeof evalResultStatusEnum.enumValues)[number];

export const evalResults = pgTable(
  "eval_results",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    evalRunId: uuid("eval_run_id")
      .notNull()
      .references(() => evalRuns.id, { onDelete: "cascade" }),
    caseId: uuid("case_id").references(() => evalCases.id, {
      onDelete: "set null",
    }),
    caseName: text("case_name").notNull(),
    input: text("input").notNull(),
    expected: text("expected").notNull(),
    grader: evalGraderEnum("grader").notNull(),
    actualOutput: text("actual_output"),
    status: evalResultStatusEnum("status").notNull(),
    reason: text("reason"),
    latencyMs: integer("latency_ms").notNull().default(0),
  },
  (table) => [index("eval_results_eval_run_id_idx").on(table.evalRunId)],
);
