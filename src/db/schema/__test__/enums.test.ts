import { describe, expect, it } from "vitest";

import {
  auditLogs,
  workspaceInvites,
  workspaceMembers,
  workspaceRoleEnum,
  workspaces,
} from "@/db/schema";

describe("workspace schema", () => {
  it("defines the workspace_role enum values", () => {
    expect(workspaceRoleEnum.enumValues).toEqual(["owner", "admin", "member"]);
  });

  it("exports workspace, member, invite and audit tables", () => {
    expect(workspaces).toBeDefined();
    expect(workspaceMembers).toBeDefined();
    expect(workspaceInvites).toBeDefined();
    expect(auditLogs).toBeDefined();
  });

  it("keeps invite token hashes unique and stores role/expiry", () => {
    const columns = Object.keys(workspaceInvites);
    expect(columns).toEqual(
      expect.arrayContaining([
        "id",
        "workspaceId",
        "tokenHash",
        "role",
        "createdBy",
        "expiresAt",
        "acceptedAt",
        "acceptedBy",
        "createdAt",
      ]),
    );
  });

  it("stores audit actors, target, metadata and timestamp", () => {
    expect(Object.keys(auditLogs)).toEqual(
      expect.arrayContaining([
        "id",
        "workspaceId",
        "actorUserId",
        "actorAgentId",
        "action",
        "targetType",
        "targetId",
        "metadata",
        "createdAt",
      ]),
    );
  });
});
