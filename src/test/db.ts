import { createRouterClient, type RouterClient } from "@orpc/server";

import { auth } from "@/lib/auth";
import router from "@/orpc/router";

export const resetDb = async (): Promise<void> => {
  const { db } = await import("@/db");
  const { sql } = await import("drizzle-orm");
  const tables = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  const names = tables.rows.map((row) => `"${row.tablename}"`);
  if (names.length > 0) {
    await db.execute(sql.raw(`TRUNCATE TABLE ${names.join(", ")} CASCADE`));
  }
};

export interface TestSession {
  userId: string;
  email: string;
  headers: Headers;
}

export const createTestSession = async (
  name: string,
  email: string,
  password = "password123",
): Promise<TestSession> => {
  const result = await auth.api.signUpEmail({
    body: { name, email, password },
    returnHeaders: true,
  });

  const cookieHeaders =
    typeof result.headers.getSetCookie === "function"
      ? result.headers.getSetCookie()
      : [result.headers.get("set-cookie") ?? ""];
  const cookie = cookieHeaders
    .map((value) => value.split(";")[0])
    .filter((value) => value.length > 0)
    .join("; ");

  const userId = (result.response.user as { id: string }).id;
  return { userId, email, headers: new Headers({ cookie }) };
};

export const makeRouterClient = (
  headers: Headers,
): RouterClient<typeof router> =>
  createRouterClient(router, {
    context: () => ({ headers }),
  });
