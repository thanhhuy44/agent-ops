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
import { user } from "./user";
import { workspaces } from "./workspace";

export const approvalStatusEnum = pgEnum("approval_status", [
  "pending",
  "approved",
  "rejected",
  "expired",
]);

export type ApprovalStatus = (typeof approvalStatusEnum.enumValues)[number];

export const approvals = pgTable(
  "approvals",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    runId: uuid("run_id")
      .notNull()
      .references(() => runs.id, { onDelete: "cascade" }),
    toolName: text("tool_name").notNull(),
    arguments: jsonb("arguments").$type<unknown>().notNull().default({}),
    summary: text("summary"),
    status: approvalStatusEnum("status").notNull().default("pending"),
    requestedAt: timestamp("requested_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: uuid("decided_by").references(() => user.id, {
      onDelete: "set null",
    }),
    decisionReason: text("decision_reason"),
  },
  (table) => [
    index("approvals_workspace_status_requested_idx").on(
      table.workspaceId,
      table.status,
      table.requestedAt.desc(),
    ),
    index("approvals_run_idx").on(table.runId),
    index("approvals_status_expires_idx").on(table.status, table.expiresAt),
  ],
);
