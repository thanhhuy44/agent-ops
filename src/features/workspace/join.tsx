import { Link } from "@tanstack/react-router";
import { MailPlusIcon, ShieldCheckIcon } from "lucide-react";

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

const BrandMark = (): React.ReactNode => {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <ShieldCheckIcon className="size-4" aria-hidden="true" />
      </span>
      <span className="text-sm font-semibold tracking-tight">Agent Ops</span>
    </div>
  );
};

export const JoinPage = (): React.ReactNode => {
  const { previewQuery, acceptMutation } = useJoinContext();

  if (previewQuery.isLoading && !previewQuery.data) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-background px-4 py-10 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -top-32 left-1/2 size-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        </div>
        <Card className="relative z-10 w-full max-w-md">
          <CardHeader className="gap-4">
            <BrandMark />
            <div className="space-y-1.5">
              <CardTitle className="text-2xl font-semibold">
                Checking invite...
              </CardTitle>
              <CardDescription>Validating your invite link.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-16 animate-pulse rounded-lg bg-muted" />
          </CardContent>
        </Card>
      </main>
    );
  }

  if (previewQuery.isError || !previewQuery.data) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-background px-4 py-10 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute -top-32 left-1/2 size-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
        </div>
        <Card className="relative z-10 w-full max-w-md">
          <CardHeader className="gap-4">
            <BrandMark />
            <div className="space-y-1.5">
              <CardTitle className="text-2xl font-semibold">
                Invite unavailable
              </CardTitle>
              <CardDescription>
                This invite link is invalid, expired or already used. Ask a
                workspace owner or admin for a new link.
              </CardDescription>
            </div>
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
    <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-background px-4 py-10 sm:px-6 lg:px-8">
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-32 left-1/2 size-96 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />
      </div>
      <Card className="relative z-10 w-full max-w-md">
        <CardHeader className="gap-4">
          <BrandMark />
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <MailPlusIcon className="size-5" aria-hidden="true" />
              <CardTitle className="text-2xl font-semibold">
                Join {invite.workspaceName}
              </CardTitle>
            </div>
            <CardDescription>
              You have been invited to join this workspace as{" "}
              <Badge variant="outline" className="capitalize">
                {invite.role}
              </Badge>
            </CardDescription>
          </div>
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
