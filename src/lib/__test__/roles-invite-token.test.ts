import { describe, expect, it } from "vitest";

import {
  canManageMembers,
  canManageWorkspace,
  canRemoveMember,
} from "@/lib/authz/workspace";
import {
  createInviteToken,
  hashInviteToken,
  INVITE_TTL_MS,
} from "@/lib/invites/token";

describe("role permission helpers", () => {
  it("allows owners and admins to manage workspace settings", () => {
    expect(canManageWorkspace("owner")).toBe(true);
    expect(canManageWorkspace("admin")).toBe(true);
    expect(canManageWorkspace("member")).toBe(false);
  });

  it("applies the member removal matrix", () => {
    expect(canRemoveMember("owner", "admin")).toBe(true);
    expect(canRemoveMember("owner", "member")).toBe(true);
    expect(canRemoveMember("admin", "member")).toBe(true);
    expect(canRemoveMember("admin", "admin")).toBe(false);
    expect(canRemoveMember("member", "member")).toBe(false);
    expect(canRemoveMember("owner", "owner")).toBe(false);
  });

  it("allows only owners and admins to manage invites and members", () => {
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("member")).toBe(false);
  });
});

describe("invite tokens", () => {
  it("generates opaque random tokens with a SHA-256 hash", () => {
    const first = createInviteToken();
    const second = createInviteToken();

    expect(first.token).not.toBe(second.token);
    expect(first.token.length).toBeGreaterThanOrEqual(40);
    expect(first.tokenHash).toHaveLength(64);
    expect(first.tokenHash).not.toBe(first.token);
    expect(hashInviteToken(first.token)).toBe(first.tokenHash);
  });

  it("uses a 7-day expiry window", () => {
    expect(INVITE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });
});
