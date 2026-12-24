import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const API_KEY_PREFIX = "aok_";

export interface GeneratedApiKey {
  key: string;
  keyPrefix: string;
  keyHash: string;
}

export const hashApiKey = (key: string): string =>
  createHash("sha256").update(key).digest("hex");

export const generateApiKey = (): GeneratedApiKey => {
  const key = `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
  return {
    key,
    keyPrefix: key.slice(0, 12),
    keyHash: hashApiKey(key),
  };
};

export const verifyApiKey = (key: string, expectedHash: string): boolean => {
  const actual = Buffer.from(hashApiKey(key), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
};
