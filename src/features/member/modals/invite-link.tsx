import { CheckIcon, CopyIcon } from "lucide-react";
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
import { formatDateTime } from "@/lib/format";

import { useMemberContext } from "../context";

export const InviteLinkModal = (): React.ReactNode => {
  const { action, setAction, revealedInvite, setRevealedInvite } =
    useMemberContext();

  if (action !== "show-invite" || !revealedInvite) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    setRevealedInvite(null);
  };

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(revealedInvite.url);
      toast.success("Invite link copied");
    } catch {
      toast.error("Failed to copy invite link");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Invite link"
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
        <CardHeader>
          <CardTitle>Invite link — copy now, shown once</CardTitle>
          <CardDescription>
            Role: {revealedInvite.role} · expires{" "}
            {formatDateTime(revealedInvite.expiresAt)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-2 rounded-lg border bg-muted/40 p-3">
            <code
              data-testid="invite-url"
              className="min-w-0 flex-1 whitespace-pre-wrap break-all font-mono text-sm"
            >
              {revealedInvite.url}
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
            Only a SHA-256 hash of this token is stored on the server.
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
