import { createFileRoute } from "@tanstack/react-router";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import { createHealthHandler } from "@/lib/health";

const handler = createHealthHandler(async () => {
  await db.execute(sql`select 1`);
});

export const Route = createFileRoute("/healthz")({
  server: {
    handlers: {
      GET: handler,
    },
  },
});
