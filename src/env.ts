import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

const evalProviderSchema = z.enum(["mock", "openai-compatible"]);

export const env = createEnv({
  server: {
    DATABASE_URL: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(1),
    BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
    PORT: z.coerce.number().int().positive().default(3000),
    EVAL_PROVIDER: evalProviderSchema.default("mock"),
    EVAL_BASE_URL: z.string().url().optional(),
    EVAL_API_KEY: z.string().min(1).optional(),
    EVAL_MODEL: z.string().min(1).optional(),
    EVAL_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
    EVAL_SUITE_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
    SEED_DEMO_EMAIL: z.string().default("demo@agent-ops.local"),
    SEED_DEMO_PASSWORD: z.string().default("demo-password-2027"),
  },
  clientPrefix: "VITE_",
  client: {
    VITE_APP_TITLE: z.string().min(1).optional(),
  },
  runtimeEnv: process.env,
  emptyStringAsUndefined: true,
  skipValidation: false,
});
