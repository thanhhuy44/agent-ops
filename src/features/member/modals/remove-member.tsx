import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useMemberContext } from "../context";

export const RemoveMemberModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedMember,
    setSelectedMember,
    removeMemberMutation,
  } = useMemberContext();

  if (action !== "remove" || !selectedMember) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    setSelectedMember(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Remove member"
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto">
        <CardHeader>
          <CardTitle>Remove member</CardTitle>
          <CardDescription>
            Remove {selectedMember.name} ({selectedMember.email}) from this
            workspace? They will lose access immediately.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={removeMemberMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={removeMemberMutation.isPending}
            onClick={() =>
              removeMemberMutation.mutate({ userId: selectedMember.userId })
            }
          >
            {removeMemberMutation.isPending ? "Removing..." : "Remove member"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
