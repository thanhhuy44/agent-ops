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

import { useEvalDetailContext } from "../context/detail";

const editSuiteSchema = z.object({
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

type EditSuiteFormValues = z.infer<typeof editSuiteSchema>;

export const EditSuiteModal = (): React.ReactNode => {
  const { action, setAction, suiteQuery, updateSuiteMutation } =
    useEvalDetailContext();
  const isOpen = action === "edit-suite";
  const suite = suiteQuery.data;

  const form = useForm<EditSuiteFormValues>({
    resolver: zodResolver(editSuiteSchema),
    defaultValues: { name: "", description: "", systemPrompt: "" },
  });

  useEffect(() => {
    if (isOpen && suite) {
      form.reset({
        name: suite.name,
        description: suite.description ?? "",
        systemPrompt: suite.systemPrompt,
      });
    }
  }, [isOpen, suite, form]);

  if (!isOpen) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    form.reset();
  };

  const onSubmit = (values: EditSuiteFormValues): void => {
    const description = values.description.trim();
    updateSuiteMutation.mutate({
      name: values.name.trim(),
      description: description.length > 0 ? description : null,
      systemPrompt: values.systemPrompt,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit eval suite"
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={updateSuiteMutation.isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>Edit eval suite</CardTitle>
          <CardDescription>
            Update the suite name, description or system prompt.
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
                      <Input {...field} />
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
                      <Textarea rows={2} {...field} />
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
                      <Textarea rows={4} {...field} />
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
                disabled={updateSuiteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={updateSuiteMutation.isPending}
              >
                {updateSuiteMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
