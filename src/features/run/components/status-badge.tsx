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
        <Badge className="bg-blue-600/10 text-blue-800 dark:bg-blue-400/10 dark:text-blue-300">
          Running
        </Badge>
      );
    case "succeeded":
      return (
        <Badge className="bg-emerald-600/10 text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-400">
          Succeeded
        </Badge>
      );
    case "failed":
      return <Badge variant="destructive">Failed</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
};
