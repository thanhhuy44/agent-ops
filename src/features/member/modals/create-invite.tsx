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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useMemberContext } from "../context";

const inviteSchema = z.object({
  role: z.enum(["admin", "member"]),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

export const CreateInviteModal = (): React.ReactNode => {
  const { action, setAction, createInviteMutation } = useMemberContext();
  const isOpen = action === "create-invite";

  const form = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { role: "member" },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset({ role: "member" });
    }
  }, [isOpen, form]);

  if (!isOpen) {
    return null;
  }

  const handleClose = (): void => {
    setAction(null);
    form.reset();
  };

  const onSubmit = (values: InviteFormValues): void => {
    createInviteMutation.mutate({ role: values.role });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Invite member"
    >
      <Card className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto">
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          onClick={handleClose}
          disabled={createInviteMutation.isPending}
          className="absolute right-3 top-3 text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
        <CardHeader>
          <CardTitle>Invite member</CardTitle>
          <CardDescription>
            Creates a single-use link valid for 7 days. The link is shown once.
          </CardDescription>
        </CardHeader>
        <Form {...form}>
          <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent>
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="member">Member</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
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
                disabled={createInviteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createInviteMutation.isPending}
              >
                {createInviteMutation.isPending
                  ? "Creating..."
                  : "Create invite link"}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    </div>
  );
};
