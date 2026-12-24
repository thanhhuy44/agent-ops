import { Loader2Icon, PlayIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useEvalDetailContext } from "../context/detail";

export const RunEvaluationButton = (): React.ReactNode => {
  const { suiteQuery, runMutation } = useEvalDetailContext();
  const cases = suiteQuery.data?.cases ?? [];
  const disabled = cases.length === 0 || runMutation.isPending;

  return (
    <Button
      type="button"
      size="sm"
      onClick={() => runMutation.mutate()}
      disabled={disabled}
      title={cases.length === 0 ? "Add a case first" : "Run evaluation"}
    >
      {runMutation.isPending ? (
        <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <PlayIcon className="size-4" aria-hidden="true" />
      )}
      {runMutation.isPending ? "Running..." : "Run evaluation"}
    </Button>
  );
};
