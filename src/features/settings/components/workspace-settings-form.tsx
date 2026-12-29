import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { Badge } from "@/components/ui/badge";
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

import { useSettingsContext } from "../context";

const renameSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(LIMITS.name, `Name must be ${LIMITS.name} characters or fewer`),
});

type RenameFormValues = z.infer<typeof renameSchema>;

export const WorkspaceSettingsForm = (): React.ReactNode => {
  const { workspaceQuery, renameMutation } = useSettingsContext();
  const workspace = workspaceQuery.data;

  const form = useForm<RenameFormValues>({
    resolver: zodResolver(renameSchema),
    defaultValues: { name: workspace?.name ?? "" },
  });

  useEffect(() => {
    if (workspace) {
      form.reset({ name: workspace.name });
    }
  }, [workspace, form]);

  if (workspaceQuery.isLoading && !workspace) {
    return <div className="h-40 animate-pulse rounded-xl border bg-muted/50" />;
  }

  if (workspaceQuery.isError && !workspace) {
    return (
      <div className="rounded-xl border border-destructive/20 bg-destructive/10 p-6 text-center text-destructive">
        <p className="font-medium">Failed to load workspace settings.</p>
      </div>
    );
  }

  if (!workspace) {
    return null;
  }

  const canManage = workspace.role === "owner" || workspace.role === "admin";

  const onSubmit = (values: RenameFormValues): void => {
    renameMutation.mutate({ name: values.name.trim() });
  };

  return (
    <div className="space-y-5">
      {!canManage ? (
        <div className="rounded-xl border p-4 text-sm text-muted-foreground">
          Only workspace owners and admins can rename this workspace.
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>
            Rename how this workspace appears to your team.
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
                    <FormLabel>Workspace name</FormLabel>
                    <FormControl>
                      <Input
                        disabled={!canManage}
                        className="max-w-md"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <dl className="grid max-w-md gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Workspace ID
                  </dt>
                  <dd className="mt-1 font-mono text-xs break-all">
                    {workspace.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Slug
                  </dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2">
                    <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs break-all">
                      {workspace.slug}
                    </code>
                    <Badge variant="outline" className="capitalize">
                      {workspace.role}
                    </Badge>
                  </dd>
                </div>
              </dl>
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={!canManage || renameMutation.isPending}
              >
                {renameMutation.isPending ? "Saving..." : "Save changes"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
