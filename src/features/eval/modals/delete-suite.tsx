import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { useEvalContext } from "../context";

export const DeleteSuiteModal = (): React.ReactNode => {
  const { action, setAction, selectedSuite, setSelectedSuite, deleteMutation } =
    useEvalContext();

  if (action !== "delete" || !selectedSuite) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    setSelectedSuite(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Delete eval suite"
    >
      <Card className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto">
        <CardHeader>
          <CardTitle>Delete eval suite</CardTitle>
          <CardDescription>
            Delete &quot;{selectedSuite.name}&quot; with its cases, runs and
            results? This cannot be undone.
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleClose}
            disabled={deleteMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => deleteMutation.mutate({ id: selectedSuite.id })}
            disabled={deleteMutation.isPending}
          >
            {deleteMutation.isPending ? "Deleting..." : "Delete suite"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
};
