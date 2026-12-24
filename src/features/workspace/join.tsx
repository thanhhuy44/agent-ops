import { Link } from "@tanstack/react-router";
import { MailPlusIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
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

import { useJoinContext } from "./context/join";

export const JoinPage = (): React.ReactNode => {
  const { previewQuery, acceptMutation } = useJoinContext();

  if (previewQuery.isLoading && !previewQuery.data) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Checking invite...</CardTitle>
            <CardDescription>Validating your invite link.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-16 animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (previewQuery.isError || !previewQuery.data) {
    return (
      <main className="flex min-h-screen items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Invite unavailable</CardTitle>
            <CardDescription>
              This invite link is invalid, expired or already used. Ask a
              workspace owner or admin for a new link.
            </CardDescription>
          </CardHeader>
          <CardFooter>
            <Button variant="outline" size="sm" render={<Link to="/w" />}>
              Go to your workspaces
            </Button>
          </CardFooter>
        </Card>
      </main>
    );
  }

  const invite = previewQuery.data;

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2">
            <MailPlusIcon className="size-5" aria-hidden="true" />
            <CardTitle>Join {invite.workspaceName}</CardTitle>
          </div>
          <CardDescription>
            You have been invited to join this workspace as{" "}
            <Badge variant="outline" className="capitalize">
              {invite.role}
            </Badge>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-muted-foreground">
          <p>
            This link is single-use and expires{" "}
            {formatDateTime(invite.expiresAt)}.
          </p>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            onClick={() => acceptMutation.mutate()}
            disabled={acceptMutation.isPending}
          >
            {acceptMutation.isPending ? "Joining..." : `Accept invite`}
          </Button>
        </CardFooter>
      </Card>
    </main>
  );
};
