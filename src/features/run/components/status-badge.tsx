import { Badge } from "@/components/ui/badge";

import type { RunStatus } from "../context";

export const RunStatusBadge = ({
  status,
}: {
  status: RunStatus;
}): React.ReactNode => {
  switch (status) {
    case "running":
      return (
        <Badge className="bg-blue-600/15 text-blue-700 dark:bg-blue-400/20 dark:text-blue-400">
          Running
        </Badge>
      );
    case "succeeded":
      return (
        <Badge className="bg-emerald-600/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-400">
          Succeeded
        </Badge>
      );
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
};
