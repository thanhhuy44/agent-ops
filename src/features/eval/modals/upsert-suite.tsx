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

import { useEvalContext } from "../context";

const upsertSuiteSchema = z.object({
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
  systemPrompt: z
    .string()
    .max(
      LIMITS.systemPrompt,
      `System prompt must be ${LIMITS.systemPrompt} characters or fewer`,
    ),
});

type UpsertSuiteFormValues = z.infer<typeof upsertSuiteSchema>;

export const UpsertSuiteModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedSuite,
    setSelectedSuite,
    createMutation,
    updateMutation,
  } = useEvalContext();

  const isEditing = action === "update" && Boolean(selectedSuite);
  const isOpen = action === "create" || action === "update";

  const form = useForm<UpsertSuiteFormValues>({
    resolver: zodResolver(upsertSuiteSchema),
    defaultValues: { name: "", description: "", systemPrompt: "" },
  });

  useEffect(() => {
    if (action === "update" && selectedSuite) {
      form.reset({
        name: selectedSuite.name,
        description: selectedSuite.description ?? "",
        systemPrompt: selectedSuite.systemPrompt,
      });
    } else if (action === "create") {
      form.reset({ name: "", description: "", systemPrompt: "" });
    }
  }, [action, selectedSuite, form]);

  if (!isOpen) {
    return null;
  }

  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleClose = (): void => {
    setAction(null);
    setSelectedSuite(null);
    form.reset();
  };

  const onSubmit = (values: UpsertSuiteFormValues): void => {
    const description = values.description.trim();
    if (isEditing && selectedSuite) {
      updateMutation.mutate({
        id: selectedSuite.id,
        name: values.name.trim(),
        description: description.length > 0 ? description : null,
        systemPrompt: values.systemPrompt,
      });
    } else {
      createMutation.mutate({
        name: values.name.trim(),
        description: description.length > 0 ? description : undefined,
        systemPrompt: values.systemPrompt,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit eval suite" : "Create eval suite"}
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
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
          <CardTitle>
            {isEditing ? "Edit eval suite" : "Create eval suite"}
          </CardTitle>
          <CardDescription>
            {isEditing
              ? "Update the suite details and system prompt."
              : "Group evaluation cases with a shared system prompt."}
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
                        placeholder="e.g. Support reply quality"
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
                        placeholder="What does this suite evaluate?"
                        rows={2}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="systemPrompt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>System prompt</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="You are a concise support agent."
                        rows={4}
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
                  ? "Saving..."
                  : isEditing
                    ? "Save changes"
                    : "Create suite"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
