import { describe, expect, it, vi } from "vitest";

import { createEvalProvider } from "@/lib/eval/provider";

describe("mock provider", () => {
  it("returns mock_output from JSON input when present", async () => {
    const provider = createEvalProvider({ provider: "mock" });
    expect(provider.identity).toEqual({ provider: "mock", model: "mock-1" });

    const stringOutput = await provider.complete({
      systemPrompt: "sys",
      input: '{"mock_output":"Thanks, we\'re on it."}',
    });
    expect(stringOutput.text).toBe("Thanks, we're on it.");
    expect(stringOutput.inputTokens).toBe(
      Math.ceil('{"mock_output":"Thanks, we\'re on it."}'.length / 4),
    );
    expect(stringOutput.outputTokens).toBe(
      Math.ceil("Thanks, we're on it.".length / 4),
    );

    const objectOutput = await provider.complete({
      systemPrompt: "sys",
      input: '{"mock_output":{"verdict":true}}',
    });
    expect(JSON.parse(objectOutput.text)).toEqual({ verdict: true });
  });

  it("returns input unchanged when not a mock_output JSON object", async () => {
    const provider = createEvalProvider({ provider: "mock" });
    const plain = await provider.complete({
      systemPrompt: "",
      input: "just text",
    });
    expect(plain.text).toBe("just text");

    const noKey = await provider.complete({
      systemPrompt: "",
      input: '{"other":1}',
    });
    expect(noKey.text).toBe('{"other":1}');

    const arrayInput = await provider.complete({
      systemPrompt: "",
      input: '["a"]',
    });
    expect(arrayInput.text).toBe('["a"]');

    const repeated = await provider.complete({
      systemPrompt: "",
      input: "just text",
    });
    expect(repeated.text).toBe(plain.text);
  });
});

describe("openai-compatible provider", () => {
  it("posts chat completions with bearer auth and parses content/usage", async () => {
    const fetchImpl = vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >(async () =>
      Response.json({
        choices: [{ message: { content: "The answer" } }],
        usage: { prompt_tokens: 11, completion_tokens: 7 },
      }),
    );
    const provider = createEvalProvider({
      provider: "openai-compatible",
      baseUrl: "https://llm.example.com/v1/",
      apiKey: "sk-test",
      model: "test-model",
      timeoutMs: 2000,
      fetchImpl,
    });

    expect(provider.identity).toEqual({
      provider: "openai-compatible",
      model: "test-model",
    });

    const result = await provider.complete({
      systemPrompt: "You are concise.",
      input: "Hi",
    });
    expect(result.text).toBe("The answer");
    expect(result.inputTokens).toBe(11);
    expect(result.outputTokens).toBe(7);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe("https://llm.example.com/v1/chat/completions");
    expect(init?.method).toBe("POST");
    expect(
      (init?.headers as Record<string, string>).authorization ??
        (init?.headers as Headers).get?.("authorization"),
    ).toBe("Bearer sk-test");
    const body = JSON.parse(String(init?.body));
    expect(body).toEqual({
      model: "test-model",
      temperature: 0,
      messages: [
        { role: "system", content: "You are concise." },
        { role: "user", content: "Hi" },
      ],
    });
  });

  it("tolerates missing usage and rejects non-2xx or malformed responses", async () => {
    const providerNoUsage = createEvalProvider({
      provider: "openai-compatible",
      baseUrl: "https://x.test/v1",
      apiKey: "k",
      model: "m",
      timeoutMs: 2000,
      fetchImpl: async () =>
        Response.json({ choices: [{ message: { content: "ok" } }] }),
    });
    const result = await providerNoUsage.complete({
      systemPrompt: "",
      input: "x",
    });
    expect(result.text).toBe("ok");
    expect(result.inputTokens).toBeUndefined();
    expect(result.outputTokens).toBeUndefined();

    const providerBadStatus = createEvalProvider({
      provider: "openai-compatible",
      baseUrl: "https://x.test/v1",
      apiKey: "k",
      model: "m",
      timeoutMs: 2000,
      fetchImpl: async () => new Response("bad gateway", { status: 502 }),
    });
    await expect(
      providerBadStatus.complete({ systemPrompt: "", input: "x" }),
    ).rejects.toThrow(/502/);

    const providerMalformed = createEvalProvider({
      provider: "openai-compatible",
      baseUrl: "https://x.test/v1",
      apiKey: "k",
      model: "m",
      timeoutMs: 2000,
      fetchImpl: async () => Response.json({ choices: [] }),
    });
    await expect(
      providerMalformed.complete({ systemPrompt: "", input: "x" }),
    ).rejects.toThrow(/malformed|choices/i);
  });

  it("aborts the request when the timeout elapses", async () => {
    const provider = createEvalProvider({
      provider: "openai-compatible",
      baseUrl: "https://x.test/v1",
      apiKey: "k",
      model: "m",
      timeoutMs: 10,
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new Error("aborted by signal"));
          });
        }),
    });

    await expect(
      provider.complete({ systemPrompt: "", input: "x" }),
    ).rejects.toThrow(/abort/i);
  });

  it("throws when openai-compatible config is missing", () => {
    expect(() =>
      createEvalProvider({
        provider: "openai-compatible",
        baseUrl: undefined,
        apiKey: undefined,
        model: undefined,
      }),
    ).toThrow(/EVAL_BASE_URL|EVAL_API_KEY|EVAL_MODEL/);
    expect(() => createEvalProvider({ provider: "other" })).toThrow(
      /Unsupported EVAL_PROVIDER/,
    );
  });
});

// Ensure global fetch isn't called in tests
vi.stubGlobal("fetch", () => {
  throw new Error("Real network calls are forbidden in tests");
});
