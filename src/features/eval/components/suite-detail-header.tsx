import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon, Edit2Icon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

import { useEvalDetailContext } from "../context/detail";

export const SuiteDetailHeader = (): React.ReactNode => {
  const { suiteQuery, workspaceSlug, setAction } = useEvalDetailContext();
  const suite = suiteQuery.data;

  if (!suite) {
    return null;
  }

  return (
    <div className="space-y-3">
      <Link
        to="/w/$workspaceSlug/evals"
        params={{ workspaceSlug }}
        className="inline-flex w-fit items-center gap-1 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
      >
        <ArrowLeftIcon className="size-4" aria-hidden="true" />
        Back to evals
      </Link>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              {suite.name}
            </h1>
            {suite.baseline ? (
              <Badge variant="outline">
                Baseline {suite.baseline.passCount}/{suite.baseline.total}
              </Badge>
            ) : (
              <Badge variant="secondary">No baseline set</Badge>
            )}
          </div>
          <p className="text-sm break-words text-muted-foreground">
            {suite.description || "No description"}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-fit shrink-0"
          onClick={() => setAction("edit-suite")}
        >
          <Edit2Icon className="size-4" aria-hidden="true" />
          Edit suite
        </Button>
      </div>
    </div>
  );
};
