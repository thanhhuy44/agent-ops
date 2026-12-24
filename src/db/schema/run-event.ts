import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { runs } from "./run";
import { workspaces } from "./workspace";

export const runEventTypeEnum = pgEnum("run_event_type", [
  "message",
  "tool_call",
  "tool_result",
  "error",
]);

export type RunEventType = (typeof runEventTypeEnum.enumValues)[number];

export const runEvents = pgTable(
  "run_events",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    type: runEventTypeEnum("type").notNull(),
    name: text("name"),
    payload: jsonb("payload").$type<unknown>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("run_events_run_created_idx").on(table.runId, table.createdAt),
    index("run_events_workspace_created_idx").on(
      table.workspaceId,
      table.createdAt,
    ),
  ],
);
