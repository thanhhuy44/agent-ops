import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { agents } from "./agent";
import { workspaces } from "./workspace";

export const agentKeys = pgTable(
  "agent_keys",
  {
    id: uuid("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    agentId: uuid("agent_id")
      .notNull()
      .unique()
      .references(() => agents.id, { onDelete: "cascade" }),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    index("agent_keys_key_prefix_idx").on(table.keyPrefix),
    index("agent_keys_workspace_id_idx").on(table.workspaceId),
  ],
);
