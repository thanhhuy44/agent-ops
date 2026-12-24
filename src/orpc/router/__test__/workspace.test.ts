import { createRouterClient, type RouterClient } from "@orpc/server";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { db } from "@/db";
import { workspaceInvites, workspaceMembers } from "@/db/schema";
import { hashInviteToken } from "@/lib/invites/token";
import router from "@/orpc/router";
import { createTestSession, resetDb } from "@/test/db";

type TestRouterClient = RouterClient<typeof router>;

const makeClient = (headers: Headers): TestRouterClient =>
  createRouterClient(router, {
    context: () => ({ headers }),
  });

const expectOrpcError = async (
  promise: Promise<unknown>,
  code: string,
): Promise<void> => {
  await expect(promise).rejects.toMatchObject({ code });
};

describe("workspace, members, invites and audit", () => {
  it("provisions a personal workspace with owner membership on signup", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice@example.com");

    const client = makeClient(alice.headers);
    const list = await client.workspace.listMine();

    expect(list).toHaveLength(1);
    expect(list[0]?.role).toBe("owner");
    expect(list[0]?.slug).toBeTruthy();

    const slug = list[0]?.slug ?? "";
    const detail = await client.workspace.getBySlug({ slug });
    expect(detail.id).toBe(list[0]?.id);
  });

  it("creates workspaces with unique slugs", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice2@example.com");
    const aliceClient = makeClient(alice.headers);

    const first = await aliceClient.workspace.create({ name: "Acme Corp" });
    expect(first.slug).toMatch(/^acme-corp/);
    expect(first.role).toBe("owner");

    const second = await aliceClient.workspace.create({ name: "Acme Corp" });
    expect(second.slug).not.toBe(first.slug);
  });

  it("returns NOT_FOUND when a non-member reads another workspace", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice3@example.com");
    const bob = await createTestSession("Bob", "bob3@example.com");
    const aliceClient = makeClient(alice.headers);
    const bobClient = makeClient(bob.headers);

    const workspace = await aliceClient.workspace.create({
      name: "Private Workspace",
    });

    await expectOrpcError(
      bobClient.workspace.getBySlug({ slug: workspace.slug }),
      "NOT_FOUND",
    );
    await expectOrpcError(
      bobClient.member.list({ workspaceSlug: workspace.slug }),
      "NOT_FOUND",
    );
  });

  it("renames a workspace for owner and writes an audit row", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice4@example.com");
    const client = makeClient(alice.headers);
    const workspace = await client.workspace.create({ name: "Old Name" });

    const renamed = await client.workspace.rename({
      workspaceSlug: workspace.slug,
      name: "New Name",
    });
    expect(renamed.name).toBe("New Name");

    const audit = await client.audit.list({ workspaceSlug: workspace.slug });
    expect(
      audit.data.some(
        (entry: { action: string }) => entry.action === "workspace.renamed",
      ),
    ).toBe(true);
  });

  it("creates a single-use invite, previews and accepts it exactly once", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice5@example.com");
    const bob = await createTestSession("Bob", "bob5@example.com");
    const aliceClient = makeClient(alice.headers);
    const bobClient = makeClient(bob.headers);
    const workspace = await aliceClient.workspace.create({
      name: "Invite Workspace",
    });

    const invite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
      role: "member",
    });
    expect(invite.url).toContain(`/join/${invite.token}`);
    const rawToken = invite.token;

    const [stored] = await db.select().from(workspaceInvites);
    expect(stored?.tokenHash).not.toBe(rawToken);
    expect(stored?.tokenHash).toHaveLength(64);

    const preview = await bobClient.member.invite.preview({ token: rawToken });
    expect(preview.workspaceName).toBe("Invite Workspace");
    expect(preview.role).toBe("member");

    const accepted = await bobClient.member.invite.accept({
      token: rawToken,
    });
    expect(accepted.slug).toBe(workspace.slug);
    expect(accepted.role).toBe("member");

    const members = await aliceClient.member.list({
      workspaceSlug: workspace.slug,
    });
    expect(members).toHaveLength(2);

    const audit = await aliceClient.audit.list({
      workspaceSlug: workspace.slug,
    });
    const actions = audit.data.map((entry: { action: string }) => entry.action);
    expect(actions).toContain("invite.created");
    expect(actions).toContain("invite.accepted");

    await expectOrpcError(
      bobClient.member.invite.accept({ token: rawToken }),
      "UNPROCESSABLE_CONTENT",
    );
  });

  it("rejects expired and revoked invites with 422", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice6@example.com");
    const bob = await createTestSession("Bob", "bob6@example.com");
    const aliceClient = makeClient(alice.headers);
    const bobClient = makeClient(bob.headers);
    const workspace = await aliceClient.workspace.create({
      name: "Invite Edge",
    });

    const expiredInvite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
    });
    await db
      .update(workspaceInvites)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(
        eq(workspaceInvites.tokenHash, hashInviteToken(expiredInvite.token)),
      );
    await expectOrpcError(
      bobClient.member.invite.accept({ token: expiredInvite.token }),
      "UNPROCESSABLE_CONTENT",
    );

    const revokedInvite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
    });
    await aliceClient.member.invite.revoke({
      workspaceSlug: workspace.slug,
      inviteId: revokedInvite.id,
    });
    await expectOrpcError(
      bobClient.member.invite.accept({ token: revokedInvite.token }),
      "UNPROCESSABLE_CONTENT",
    );
  });

  it("enforces the member removal role matrix and protects the last owner", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice7@example.com");
    const bob = await createTestSession("Bob", "bob7@example.com");
    const carol = await createTestSession("Carol", "carol7@example.com");
    const aliceClient = makeClient(alice.headers);
    const bobClient = makeClient(bob.headers);
    const carolClient = makeClient(carol.headers);
    const workspace = await aliceClient.workspace.create({
      name: "Role Workspace",
    });

    const adminInvite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
      role: "admin",
    });
    await bobClient.member.invite.accept({ token: adminInvite.token });
    const memberInvite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
      role: "member",
    });
    await carolClient.member.invite.accept({ token: memberInvite.token });

    await expectOrpcError(
      carolClient.member.invite.create({ workspaceSlug: workspace.slug }),
      "FORBIDDEN",
    );

    await expectOrpcError(
      bobClient.member.remove({
        workspaceSlug: workspace.slug,
        userId: bob.userId,
      }),
      "FORBIDDEN",
    );
    const removed = await bobClient.member.remove({
      workspaceSlug: workspace.slug,
      userId: carol.userId,
    });
    expect(removed).toEqual({ success: true });

    await expectOrpcError(
      aliceClient.member.remove({
        workspaceSlug: workspace.slug,
        userId: alice.userId,
      }),
      "FORBIDDEN",
    );
    const remaining = await db.select().from(workspaceMembers);
    expect(remaining.some((m) => m.userId === alice.userId)).toBe(true);
  });

  it("does not allow a member to perform owner/admin actions", async () => {
    await resetDb();
    const alice = await createTestSession("Alice", "alice8@example.com");
    const bob = await createTestSession("Bob", "bob8@example.com");
    const aliceClient = makeClient(alice.headers);
    const bobClient = makeClient(bob.headers);
    const workspace = await aliceClient.workspace.create({
      name: "Member Check",
    });
    const invite = await aliceClient.member.invite.create({
      workspaceSlug: workspace.slug,
    });
    await bobClient.member.invite.accept({ token: invite.token });

    await expectOrpcError(
      bobClient.workspace.rename({
        workspaceSlug: workspace.slug,
        name: "Hijacked",
      }),
      "FORBIDDEN",
    );
  });
});
