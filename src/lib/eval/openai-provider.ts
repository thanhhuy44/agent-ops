import type { EvalProvider } from "./provider";

export interface OpenAICompatibleProviderConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

interface OpenAIResponse {
  choices?: Array<{ message?: { content?: unknown } }>;
  usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
}

export const createOpenAICompatibleProvider = (
  config: OpenAICompatibleProviderConfig,
): EvalProvider => ({
  identity: { provider: "openai-compatible", model: config.model },
  complete: async ({ systemPrompt, input, signal }) => {
    const startedAt = Date.now();
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(() => {
      timeoutController.abort(new Error("Provider request timed out"));
    }, config.timeoutMs);
    const combinedSignal = signal
      ? AbortSignal.any([signal, timeoutController.signal])
      : timeoutController.signal;

    const fetchImpl = config.fetchImpl ?? fetch;
    try {
      const response = await fetchImpl(
        `${config.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model,
            temperature: 0,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: input },
            ],
          }),
          signal: combinedSignal,
        },
      );

      if (!response.ok) {
        const bodyText = await response.text().catch(() => "");
        throw new Error(
          `Provider returned ${response.status}${bodyText ? `: ${bodyText.slice(0, 200)}` : ""}`,
        );
      }

      let payload: OpenAIResponse;
      try {
        payload = (await response.json()) as OpenAIResponse;
      } catch {
        throw new Error("Malformed provider response: invalid JSON");
      }
      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new Error(
          "Malformed provider response: missing choices[0].message.content",
        );
      }
      const inputTokens =
        typeof payload.usage?.prompt_tokens === "number"
          ? payload.usage.prompt_tokens
          : undefined;
      const outputTokens =
        typeof payload.usage?.completion_tokens === "number"
          ? payload.usage.completion_tokens
          : undefined;

      return {
        text: content,
        inputTokens,
        outputTokens,
        latencyMs: Date.now() - startedAt,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  },
});
