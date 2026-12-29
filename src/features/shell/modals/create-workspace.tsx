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
import { Input } from "@/components/ui/input";
import { LIMITS } from "@/lib/limits";

import { useShellContext } from "../context";

const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Workspace name is required")
    .max(LIMITS.name, `Name must be ${LIMITS.name} characters or fewer`),
});

type CreateWorkspaceFormValues = z.infer<typeof createWorkspaceSchema>;

export const CreateWorkspaceModal = (): React.ReactNode => {
  const { action, setAction, createWorkspaceMutation } = useShellContext();
  const isOpen = action === "create-workspace";

  const form = useForm<CreateWorkspaceFormValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "" },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset({ name: "" });
    }
  }, [isOpen, form]);

  if (!isOpen) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    form.reset();
  };

  const onSubmit = (values: CreateWorkspaceFormValues): void => {
    createWorkspaceMutation.mutate(values);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create workspace"
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={createWorkspaceMutation.isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>Create workspace</CardTitle>
          <CardDescription>
            Workspaces keep agents, runs, approvals and evals isolated.
          </CardDescription>
        </CardHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent>
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. Production Ops"
                        autoFocus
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
                disabled={createWorkspaceMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createWorkspaceMutation.isPending}
              >
                {createWorkspaceMutation.isPending
                  ? "Creating..."
                  : "Create workspace"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
