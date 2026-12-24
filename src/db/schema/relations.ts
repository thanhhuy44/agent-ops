import { relations } from "drizzle-orm";

import { account } from "./account";
import { agents } from "./agent";
import { agentKeys } from "./agent-key";
import { approvals } from "./approval";
import { auditLogs } from "./audit-log";
import { evalCases } from "./eval-case";
import { evalResults } from "./eval-result";
import { evalRuns } from "./eval-run";
import { evalSuites } from "./eval-suite";
import { runs } from "./run";
import { runEvents } from "./run-event";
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
  decidedApprovals: many(approvals),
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
  agents: many(agents),
  runs: many(runs),
  runEvents: many(runEvents),
  approvals: many(approvals),
  evalSuites: many(evalSuites),
  evalRuns: many(evalRuns),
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

export const agentsRelations = relations(agents, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [agents.workspaceId],
    references: [workspaces.id],
  }),
  key: one(agentKeys),
  runs: many(runs),
}));

export const agentKeysRelations = relations(agentKeys, ({ one }) => ({
  agent: one(agents, {
    fields: [agentKeys.agentId],
    references: [agents.id],
  }),
  workspace: one(workspaces, {
    fields: [agentKeys.workspaceId],
    references: [workspaces.id],
  }),
}));

export const runsRelations = relations(runs, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [runs.workspaceId],
    references: [workspaces.id],
  }),
  agent: one(agents, {
    fields: [runs.agentId],
    references: [agents.id],
  }),
  events: many(runEvents),
  approvals: many(approvals),
}));

export const runEventsRelations = relations(runEvents, ({ one }) => ({
  run: one(runs, {
    fields: [runEvents.runId],
    references: [runs.id],
  }),
  workspace: one(workspaces, {
    fields: [runEvents.workspaceId],
    references: [workspaces.id],
  }),
}));

export const approvalsRelations = relations(approvals, ({ one }) => ({
  workspace: one(workspaces, {
    fields: [approvals.workspaceId],
    references: [workspaces.id],
  }),
  run: one(runs, {
    fields: [approvals.runId],
    references: [runs.id],
  }),
  decider: one(user, {
    fields: [approvals.decidedBy],
    references: [user.id],
  }),
}));

export const evalSuitesRelations = relations(evalSuites, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [evalSuites.workspaceId],
    references: [workspaces.id],
  }),
  cases: many(evalCases),
  runs: many(evalRuns),
}));

export const evalCasesRelations = relations(evalCases, ({ one }) => ({
  suite: one(evalSuites, {
    fields: [evalCases.suiteId],
    references: [evalSuites.id],
  }),
}));

export const evalRunsRelations = relations(evalRuns, ({ one, many }) => ({
  workspace: one(workspaces, {
    fields: [evalRuns.workspaceId],
    references: [workspaces.id],
  }),
  suite: one(evalSuites, {
    fields: [evalRuns.suiteId],
    references: [evalSuites.id],
  }),
  results: many(evalResults),
}));

export const evalResultsRelations = relations(evalResults, ({ one }) => ({
  evalRun: one(evalRuns, {
    fields: [evalResults.evalRunId],
    references: [evalRuns.id],
  }),
  case: one(evalCases, {
    fields: [evalResults.caseId],
    references: [evalCases.id],
  }),
}));
