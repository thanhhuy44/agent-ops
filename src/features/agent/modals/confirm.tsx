import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useAgentContext } from "../context";

export const AgentConfirmModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedAgent,
    setSelectedAgent,
    deleteMutation,
    rotateKeyMutation,
    revokeKeyMutation,
  } = useAgentContext();

  const isOpen =
    (action === "delete" || action === "rotate" || action === "revoke") &&
    Boolean(selectedAgent);

  if (!isOpen || !selectedAgent) {
    return null;
  }

  const isPending =
    deleteMutation.isPending ||
    rotateKeyMutation.isPending ||
    revokeKeyMutation.isPending;

  const handleClose = (): void => {
    setAction(null);
    setSelectedAgent(null);
  };

  const config =
    action === "delete"
      ? {
          title: "Delete agent",
          description: `Delete "${selectedAgent.name}" and all of its keys and runs? This cannot be undone.`,
          confirmLabel: "Delete agent",
          pendingLabel: "Deleting...",
          variant: "destructive" as const,
          onConfirm: () => deleteMutation.mutate({ id: selectedAgent.id }),
        }
      : action === "rotate"
        ? {
            title: "Rotate API key",
            description: `Rotate the key for "${selectedAgent.name}"? The current key stops working immediately and the new key is shown once.`,
            confirmLabel: "Rotate key",
            pendingLabel: "Rotating...",
            variant: "default" as const,
            onConfirm: () => rotateKeyMutation.mutate({ id: selectedAgent.id }),
          }
        : {
            title: "Revoke API key",
            description: `Revoke the key for "${selectedAgent.name}"? API requests with this key will fail until a new key is rotated.`,
            confirmLabel: "Revoke key",
            pendingLabel: "Revoking...",
            variant: "destructive" as const,
            onConfirm: () => revokeKeyMutation.mutate({ id: selectedAgent.id }),
          };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto">
        <CardHeader>
          <CardTitle>{config.title}</CardTitle>
          <CardDescription>{config.description}</CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={config.variant}
            size="sm"
            onClick={config.onConfirm}
            disabled={isPending}
          >
            {isPending ? config.pendingLabel : config.confirmLabel}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
