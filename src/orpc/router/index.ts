import { agentRouter } from "./agent";
import { approvalRouter } from "./approval";
import { auditRouter } from "./audit";
import { evalRouter } from "./eval";
import { memberRouter } from "./member";
import { runRouter } from "./run";
import { workspaceRouter } from "./workspace";

export default {
  workspace: workspaceRouter,
  member: memberRouter,
  audit: auditRouter,
  agent: agentRouter,
  approval: approvalRouter,
  run: runRouter,
  eval: evalRouter,
};
