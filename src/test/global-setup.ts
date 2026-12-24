import { config } from "dotenv";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

config({ path: [".env.local", ".env"], quiet: true });

const defaultTestUrl =
  "postgresql://postgres:postgres@localhost:55432/agent_ops_test";

export default async (): Promise<void> => {
  const url = process.env.TEST_DATABASE_URL ?? defaultTestUrl;
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  } finally {
    await client.end();
  }
};
