import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useAgentContext } from "../context";

export const AgentHeader = (): React.ReactNode => {
  const { setAction, setSelectedAgent } = useAgentContext();

  const handleCreate = (): void => {
    setSelectedAgent(null);
    setAction("create");
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Agents</h1>
        <p className="text-sm text-muted-foreground">
          Register agents and manage the API keys they use to report runs.
        </p>
      </div>
      <Button onClick={handleCreate} className="w-fit">
        <PlusIcon className="size-4" aria-hidden="true" />
        Create agent
      </Button>
    </div>
  );
};
