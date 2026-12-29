import { CheckIcon, CopyIcon, KeyRoundIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useAgentContext } from "../context";

export const ApiKeyRevealModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedAgent,
    setSelectedAgent,
    revealedApiKey,
    setRevealedApiKey,
  } = useAgentContext();

  if (action !== "show-key" || !revealedApiKey) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    setSelectedAgent(null);
    setRevealedApiKey(null);
  };

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(revealedApiKey);
      toast.success("API key copied");
    } catch {
      toast.error("Failed to copy API key");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API key"
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
        <CardHeader>
          <div className="flex items-center gap-2">
            <KeyRoundIcon className="size-4" aria-hidden="true" />
            <CardTitle>API key — copy now, shown once</CardTitle>
          </div>
          <CardDescription>
            {selectedAgent
              ? `New key for ${selectedAgent.name}.`
              : "Store this key somewhere safe."}{" "}
            You will not be able to see it again.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3">
            <code
              data-testid="revealed-api-key"
              className="min-w-0 flex-1 break-all font-mono text-sm"
            >
              {revealedApiKey}
            </code>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopy()}
            >
              <CopyIcon className="size-4" aria-hidden="true" />
              Copy
            </Button>
          </div>
          <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <CheckIcon className="size-3.5" aria-hidden="true" />
            Only a SHA-256 hash and prefix are stored on the server.
          </p>
        </CardContent>
        <CardFooter className="flex justify-end">
          <Button type="button" size="sm" onClick={handleClose}>
            Done
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
