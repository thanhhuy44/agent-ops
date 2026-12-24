import { describe, expect, it } from "vitest";

import { generateApiKey, hashApiKey, verifyApiKey } from "@/lib/api-keys/keys";

describe("API key crypto", () => {
  it("generates aok_ keys with 47 chars, 12-char prefix and SHA-256 hash", () => {
    const generated = generateApiKey();

    expect(generated.key.startsWith("aok_")).toBe(true);
    expect(generated.key).toHaveLength(47);
    expect(generated.keyPrefix).toBe(generated.key.slice(0, 12));
    expect(generated.keyHash).toBe(hashApiKey(generated.key));
    expect(generated.keyHash).toHaveLength(64);
    expect(generated.keyHash).not.toBe(generated.key);
  });

  it("generates unique keys", () => {
    const first = generateApiKey();
    const second = generateApiKey();
    expect(first.key).not.toBe(second.key);
    expect(first.keyHash).not.toBe(second.keyHash);
  });

  it("verifies matching keys with timing-safe comparison and rejects others", () => {
    const generated = generateApiKey();
    expect(verifyApiKey(generated.key, generated.keyHash)).toBe(true);
    expect(verifyApiKey(`${generated.key}x`, generated.keyHash)).toBe(false);
    expect(verifyApiKey(generated.key, "not-a-hash")).toBe(false);
  });
});
