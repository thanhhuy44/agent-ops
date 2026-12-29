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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { LIMITS } from "@/lib/limits";

import { useEvalDetailContext } from "../context/detail";

const upsertCaseSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(LIMITS.name, `Name must be ${LIMITS.name} characters or fewer`),
    input: z
      .string()
      .min(1, "Input is required")
      .max(
        LIMITS.evalText,
        `Input must be ${LIMITS.evalText} characters or fewer`,
      ),
    expected: z
      .string()
      .max(
        LIMITS.evalText,
        `Expected must be ${LIMITS.evalText} characters or fewer`,
      ),
    grader: z.enum(["exact", "contains", "not_contains", "json_field"]),
    path: z.string().max(LIMITS.name),
  })
  .superRefine((value, ctx) => {
    if (value.grader === "json_field" && value.path.trim().length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["path"],
        message: "Path is required for json_field",
      });
    }
  });

type UpsertCaseFormValues = z.infer<typeof upsertCaseSchema>;

export const UpsertCaseModal = (): React.ReactNode => {
  const {
    action,
    setAction,
    selectedCase,
    setSelectedCase,
    upsertCaseMutation,
  } = useEvalDetailContext();

  const isEditing = action === "update-case" && Boolean(selectedCase);
  const isOpen = action === "create-case" || action === "update-case";

  const form = useForm<UpsertCaseFormValues>({
    resolver: zodResolver(upsertCaseSchema),
    defaultValues: {
      name: "",
      input: "",
      expected: "",
      grader: "exact",
      path: "",
    },
  });

  useEffect(() => {
    if (action === "update-case" && selectedCase) {
      form.reset({
        name: selectedCase.name,
        input: selectedCase.input,
        expected: selectedCase.expected,
        grader: selectedCase.grader,
        path:
          typeof selectedCase.graderConfig.path === "string"
            ? selectedCase.graderConfig.path
            : "",
      });
    } else if (action === "create-case") {
      form.reset({
        name: "",
        input: "",
        expected: "",
        grader: "exact",
        path: "",
      });
    }
  }, [action, selectedCase, form]);

  if (!isOpen) {
    return null;
  }

  const grader = form.watch("grader");

  const handleClose = (): void => {
    setAction(null);
    setSelectedCase(null);
    form.reset();
  };

  const onSubmit = (values: UpsertCaseFormValues): void => {
    upsertCaseMutation.mutate({
      id: selectedCase?.id,
      name: values.name.trim(),
      input: values.input,
      expected: values.expected,
      grader: values.grader,
      graderConfig:
        values.grader === "json_field" ? { path: values.path.trim() } : {},
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit eval case" : "Add eval case"}
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={upsertCaseMutation.isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>
            {isEditing ? "Edit eval case" : "Add eval case"}
          </CardTitle>
          <CardDescription>
            Cases run sequentially against the configured eval provider.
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
                        placeholder="e.g. Refund window"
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
                name="grader"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Grader</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select a grader" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="exact">Exact</SelectItem>
                          <SelectItem value="contains">Contains</SelectItem>
                          <SelectItem value="not_contains">
                            Not contains
                          </SelectItem>
                          <SelectItem value="json_field">JSON field</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {grader === "json_field" ? (
                <FormField
                  control={form.control}
                  name="path"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>JSON path</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g. verdict or items.0.ok"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ) : null}
              <FormField
                control={form.control}
                name="input"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Input</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder='{"mock_output":"..."}'
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="expected"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Expected</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Expected output or JSON value"
                        rows={2}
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
                disabled={upsertCaseMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={upsertCaseMutation.isPending}
              >
                {upsertCaseMutation.isPending
                  ? "Saving..."
                  : isEditing
                    ? "Save case"
                    : "Add case"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
