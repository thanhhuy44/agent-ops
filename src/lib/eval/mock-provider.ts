import type { EvalProvider } from "./provider";

export const createMockProvider = (): EvalProvider => ({
  identity: { provider: "mock", model: "mock-1" },
  complete: async ({ input }) => {
    const startedAt = Date.now();
    let text = input;
    try {
      const parsed: unknown = JSON.parse(input);
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed) &&
        "mock_output" in parsed
      ) {
        const mockOutput = parsed.mock_output;
        text =
          typeof mockOutput === "string"
            ? mockOutput
            : JSON.stringify(mockOutput);
      }
    } catch {
      text = input;
    }
    return {
      text,
      inputTokens: Math.ceil(input.length / 4),
      outputTokens: Math.ceil(text.length / 4),
      latencyMs: Date.now() - startedAt,
    };
  },
});
