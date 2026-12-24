import { createMockProvider } from "./mock-provider";
import { createOpenAICompatibleProvider } from "./openai-provider";

export interface EvalCompletionInput {
  systemPrompt: string;
  input: string;
  signal?: AbortSignal;
}

export interface EvalCompletionResult {
  text: string;
  inputTokens?: number;
  outputTokens?: number;
  latencyMs?: number;
}

export interface EvalProviderIdentity {
  provider: string;
  model: string | null;
}

export interface EvalProvider {
  identity: EvalProviderIdentity;
  complete: (input: EvalCompletionInput) => Promise<EvalCompletionResult>;
}

export interface EvalProviderOptions {
  provider?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const createEvalProvider = (
  options: EvalProviderOptions = {},
): EvalProvider => {
  const kind = options.provider ?? process.env.EVAL_PROVIDER ?? "mock";
  if (kind === "mock") {
    return createMockProvider();
  }
  if (kind === "openai-compatible") {
    const baseUrl = options.baseUrl ?? process.env.EVAL_BASE_URL;
    const apiKey = options.apiKey ?? process.env.EVAL_API_KEY;
    const model = options.model ?? process.env.EVAL_MODEL;
    if (!baseUrl || !apiKey || !model) {
      throw new Error(
        "EVAL_BASE_URL, EVAL_API_KEY and EVAL_MODEL are required when EVAL_PROVIDER=openai-compatible",
      );
    }
    const timeoutMs =
      options.timeoutMs ?? Number(process.env.EVAL_TIMEOUT_MS ?? "15000");
    return createOpenAICompatibleProvider({
      baseUrl,
      apiKey,
      model,
      timeoutMs:
        Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 15000,
      fetchImpl: options.fetchImpl,
    });
  }
  throw new Error(`Unsupported EVAL_PROVIDER: ${kind}`);
};
