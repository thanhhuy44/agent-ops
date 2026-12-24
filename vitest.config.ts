import viteReact from "@vitejs/plugin-react";
import { config } from "dotenv";
import { defineConfig } from "vitest/config";

config({ path: [".env.local", ".env"], quiet: true });

const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:55432/agent_ops_test";

process.env.DATABASE_URL = testDatabaseUrl;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [viteReact()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    globalSetup: ["./src/test/global-setup.ts"],
    fileParallelism: false,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    env: {
      DATABASE_URL: testDatabaseUrl,
      BETTER_AUTH_URL: "http://localhost:3000",
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ??
        "test-secret-agent-ops-please-change-me-2027",
      EVAL_PROVIDER: "mock",
      EVAL_TIMEOUT_MS: "15000",
    },
  },
});
