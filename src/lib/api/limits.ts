import { ORPCError } from "@orpc/server";

import { LIMITS } from "@/lib/limits";

export const jsonByteLength = (value: unknown): number => {
  const serialized = JSON.stringify(value) ?? "";
  return new TextEncoder().encode(serialized).length;
};

export const assertJsonBytes = (
  value: unknown,
  maxBytes: number,
  field: string,
): void => {
  if (jsonByteLength(value) > maxBytes) {
    throw new ORPCError("payload_too_large", {
      status: 413,
      message: `${field} exceeds ${maxBytes} bytes`,
      data: { field, maxBytes },
    });
  }
};

export const isJsonContentType = (value: string | null): boolean => {
  if (!value) {
    return false;
  }
  return /^application\/(?:[a-z0-9!#$&^_.+-]+\+)?json(?:\s*;|$)/i.test(
    value.trim(),
  );
};

export const exceedsBodyLimit = (text: string): boolean =>
  new TextEncoder().encode(text).length > LIMITS.bodyBytes;
