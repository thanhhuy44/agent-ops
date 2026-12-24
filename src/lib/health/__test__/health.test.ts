import { describe, expect, it, vi } from "vitest";

import { createHealthHandler } from "@/lib/health";

describe("health handler", () => {
  it("returns 200 { ok: true } when the database ping succeeds", async () => {
    const ping = vi.fn<() => Promise<unknown>>().mockResolvedValue({});
    const handler = createHealthHandler(ping);

    const response = await handler();

    expect(ping).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 when the database ping fails", async () => {
    const ping = vi
      .fn<() => Promise<unknown>>()
      .mockRejectedValue(new Error("connection refused"));
    const handler = createHealthHandler(ping);

    const response = await handler();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ ok: false });
  });
});
