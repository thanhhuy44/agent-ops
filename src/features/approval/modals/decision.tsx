import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { XIcon } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/limits";

import { useApprovalContext } from "../context";

const decisionSchema = z.object({
  reason: z
    .string()
    .max(LIMITS.reason, `Reason must be ${LIMITS.reason} characters or fewer`),
});

type DecisionFormValues = z.infer<typeof decisionSchema>;

export const DecisionModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedApproval,
    setSelectedApproval,
    decideMutation,
  } = useApprovalContext();

  const isOpen =
    (action === "approve" || action === "reject") && Boolean(selectedApproval);

  const form = useForm<DecisionFormValues>({
    resolver: zodResolver(decisionSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset({ reason: "" });
    }
  }, [isOpen, action, selectedApproval, form]);

  if (!isOpen || !selectedApproval) {
    return null;
  }

  const isApprove = action === "approve";

  const handleClose = (): void => {
    setAction(null);
    setSelectedApproval(null);
    form.reset();
  };

  const onSubmit = (values: DecisionFormValues): void => {
    const reason = values.reason.trim();
    decideMutation.mutate({
      id: selectedApproval.id,
      decision: isApprove ? "approved" : "rejected",
      reason: reason.length > 0 ? reason : undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isApprove ? "Approve tool call" : "Reject tool call"}
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={decideMutation.isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>
            {isApprove ? "Approve tool call" : "Reject tool call"}
          </CardTitle>
          <CardDescription>
            {isApprove
              ? "The agent will be able to continue with this tool call."
              : "The agent will see this tool call was rejected."}
          </CardDescription>
        </CardHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <p className="break-all font-mono text-sm font-medium">
                  {selectedApproval.toolName}
                </p>
                {selectedApproval.summary ? (
                  <p className="text-sm break-words text-muted-foreground">
                    {selectedApproval.summary}
                  </p>
                ) : null}
                <pre className="max-h-48 max-w-full overflow-auto rounded-lg border bg-muted p-3 font-mono text-xs">
                  {JSON.stringify(selectedApproval.arguments ?? {}, null, 2)}
                </pre>
              </div>
              <FormField
                control={form.control}
                name="reason"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reason (optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Add context for the audit log"
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleClose}
                disabled={decideMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                variant={isApprove ? "default" : "destructive"}
                disabled={decideMutation.isPending}
              >
                {decideMutation.isPending
                  ? isApprove
                    ? "Approving..."
                    : "Rejecting..."
                  : isApprove
                    ? "Approve"
                    : "Reject"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
