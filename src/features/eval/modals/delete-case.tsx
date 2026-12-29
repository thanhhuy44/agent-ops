import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useEvalDetailContext } from "../context/detail";

export const DeleteCaseModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedCase,
    setSelectedCase,
    deleteCaseMutation,
  } = useEvalDetailContext();

  if (action !== "delete-case" || !selectedCase) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    setSelectedCase(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Delete eval case"
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto">
        <CardHeader>
          <CardTitle>Delete eval case</CardTitle>
          <CardDescription>
            Delete &quot;{selectedCase.name}&quot; from this suite? Past run
            results keep their snapshot.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={deleteCaseMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={deleteCaseMutation.isPending}
            onClick={() => deleteCaseMutation.mutate({ id: selectedCase.id })}
          >
            {deleteCaseMutation.isPending ? "Deleting..." : "Delete case"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
