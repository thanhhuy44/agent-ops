import { UserPlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

import { useMemberContext } from "../context";

export const MemberHeader = (): React.ReactNode => {
  const { workspaceQuery, setAction } = useMemberContext();
  const role = workspaceQuery.data?.role;
  const canManage = role === "owner" || role === "admin";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
        <p className="text-sm text-muted-foreground">
          People with access to this workspace and pending invite links.
        </p>
      </div>
      {canManage ? (
        <Button
          type="button"
          className="w-fit"
          onClick={() => setAction("create-invite")}
        >
          <UserPlusIcon className="size-4" aria-hidden="true" />
          Invite member
        </Button>
      ) : null}
    </div>
  );
};
