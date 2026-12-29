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
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/limits";

import { useAgentContext } from "../context";

const upsertAgentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(LIMITS.name, `Name must be ${LIMITS.name} characters or fewer`),
  description: z
    .string()
    .max(
      LIMITS.description,
      `Description must be ${LIMITS.description} characters or fewer`,
    ),
});

type UpsertAgentFormValues = z.infer<typeof upsertAgentSchema>;

export const UpsertAgentModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedAgent,
    setSelectedAgent,
    createMutation,
    updateMutation,
  } = useAgentContext();

  const isEditing = action === "update" && Boolean(selectedAgent);
  const isOpen = action === "create" || action === "update";

  const form = useForm<UpsertAgentFormValues>({
    resolver: zodResolver(upsertAgentSchema),
    defaultValues: { name: "", description: "" },
  });

  useEffect(() => {
    if (action === "update" && selectedAgent) {
      form.reset({
        name: selectedAgent.name,
        description: selectedAgent.description ?? "",
      });
    } else if (action === "create") {
      form.reset({ name: "", description: "" });
    }
  }, [action, selectedAgent, form]);

  if (!isOpen) {
    return null;
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleClose = (): void => {
    setAction(null);
    setSelectedAgent(null);
    form.reset();
  };

  const onSubmit = (values: UpsertAgentFormValues): void => {
    const description = values.description.trim();
    if (isEditing && selectedAgent) {
      updateMutation.mutate({
        id: selectedAgent.id,
        name: values.name.trim(),
        description: description.length > 0 ? description : null,
      });
    } else {
      createMutation.mutate({
        name: values.name.trim(),
        description: description.length > 0 ? description : undefined,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit agent" : "Create agent"}
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>{isEditing ? "Edit agent" : "Create agent"}</CardTitle>
          <CardDescription>
            {isEditing
              ? "Update the agent's name or description."
              : "Creates the agent and a one-time API key."}
          </CardDescription>
        </CardHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="e.g. support-agent"
                        autoFocus
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Optional description"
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
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending
                  ? isEditing
                    ? "Saving..."
                    : "Creating..."
                  : isEditing
                    ? "Save changes"
                    : "Create agent"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
