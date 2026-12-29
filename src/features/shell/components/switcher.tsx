import { useNavigate } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useShellContext } from "../context";

export const WorkspaceSwitcher = (): React.ReactNode => {
  const { workspace, workspacesQuery, setAction } = useShellContext();
  const navigate = useNavigate();

  const workspaces = workspacesQuery.data ?? [
    {
      id: workspace.id,
      name: workspace.name,
      slug: workspace.slug,
      role: workspace.role,
      createdAt: new Date(),
    },
  ];

  const handleChange = (value: string | null): void => {
    if (!value || value === workspace.slug) {
      return;
    }
    void navigate({
      to: "/w/$workspaceSlug",
      params: { workspaceSlug: value },
    });
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <Select value={workspace.slug} onValueChange={handleChange}>
        <SelectTrigger
          aria-label="Switch workspace"
          className="h-9 w-full min-w-0 flex-1 bg-background"
        >
          <SelectValue placeholder="Select workspace" />
        </SelectTrigger>
        <SelectContent>
          {workspaces.map((item) => (
            <SelectItem key={item.id} value={item.slug}>
              {item.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Create workspace"
        title="Create workspace"
        onClick={() => setAction("create-workspace")}
      >
        <PlusIcon className="size-4" />
      </Button>
    </div>
  );
};
