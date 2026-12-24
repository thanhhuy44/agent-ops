import {
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { evalSuites } from "./eval-suite";

export const evalGraderEnum = pgEnum("eval_grader", [
  "exact",
  "contains",
  "not_contains",
  "json_field",
]);

export type EvalGrader = (typeof evalGraderEnum.enumValues)[number];

export const evalCases = pgTable(
  "eval_cases",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    suiteId: uuid("suite_id")
      .notNull()
      .references(() => evalSuites.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    input: text("input").notNull(),
    expected: text("expected").notNull(),
    grader: evalGraderEnum("grader").notNull(),
    graderConfig: jsonb("grader_config")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("eval_cases_suite_position_unique").on(
      table.suiteId,
      table.position,
    ),
  ],
);
