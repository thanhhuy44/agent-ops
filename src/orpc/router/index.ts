import { auditRouter } from "./audit";
import { memberRouter } from "./member";
import { workspaceRouter } from "./workspace";

export default {
  workspace: workspaceRouter,
  member: memberRouter,
  audit: auditRouter,
};
