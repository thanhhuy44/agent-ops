import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useEvalContext } from "../context";

export const EvalHeader = (): React.ReactNode => {
  const { setAction, setSelectedSuite } = useEvalContext();

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Evals</h1>
        <p className="text-sm text-muted-foreground">
          Evaluation suites and regression checks for your agents.
        </p>
      </div>
      <Button
        type="button"
        className="w-fit"
        onClick={() => {
          setSelectedSuite(null);
          setAction("create");
        }}
      >
        <PlusIcon className="size-4" aria-hidden="true" />
        Create suite
      </Button>
    </div>
  );
};
