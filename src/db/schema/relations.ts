import { relations } from "drizzle-orm";

import { account } from "./account";
import { auditLogs } from "./audit-log";
import { session } from "./session";
import { user } from "./user";
import { workspaces } from "./workspace";
import { workspaceInvites } from "./workspace-invite";
import { workspaceMembers } from "./workspace-member";

export const userRelations = relations(user, ({ many }) => ({
  sessions: many(session),
  accounts: many(account),
  memberships: many(workspaceMembers),
  createdInvites: many(workspaceInvites, { relationName: "inviteCreator" }),
  acceptedInvites: many(workspaceInvites, { relationName: "inviteAcceptor" }),
  auditLogs: many(auditLogs),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}));

export const workspacesRelations = relations(workspaces, ({ many }) => ({
  members: many(workspaceMembers),
  invites: many(workspaceInvites),
  auditLogs: many(auditLogs),
}));

export const workspaceMembersRelations = relations(
  workspaceMembers,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceMembers.workspaceId],
      references: [workspaces.id],
    }),
    user: one(user, {
      fields: [workspaceMembers.userId],
      references: [user.id],
    }),
  }),
);

export const workspaceInvitesRelations = relations(
  workspaceInvites,
  ({ one }) => ({
    workspace: one(workspaces, {
      fields: [workspaceInvites.workspaceId],
      references: [workspaces.id],
    }),
    creator: one(user, {
      fields: [workspaceInvites.createdBy],
      references: [user.id],
      relationName: "inviteCreator",
    }),
    acceptor: one(user, {
      fields: [workspaceInvites.acceptedBy],
      references: [user.id],
      relationName: "inviteAcceptor",
    }),
  }),
);

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [auditLogs.workspaceId],
    references: [workspaces.id],
  }),
  actorUser: one(user, {
    fields: [auditLogs.actorUserId],
    references: [user.id],
  }),
}));
