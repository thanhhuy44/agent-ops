import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ContextModule from "../context";
import { UpsertAgentModal } from "../modals/upsert";
import { makeAgentContext } from "./fixtures";

describe("UpsertAgentModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns nothing when closed", () => {
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(
      makeAgentContext({ action: null }),
    );
    const { container } = render(<UpsertAgentModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("validates required name", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({ action: "create" });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<UpsertAgentModal />);
    await user.click(screen.getByRole("button", { name: "Create agent" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(context.createMutation.mutate).not.toHaveBeenCalled();
  });

  it("submits create values", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({ action: "create" });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<UpsertAgentModal />);
    await user.type(screen.getByLabelText("Name"), "support-agent");
    await user.type(screen.getByLabelText("Description"), "Handles tickets");
    await user.click(screen.getByRole("button", { name: "Create agent" }));

    await waitFor(() => {
      expect(context.createMutation.mutate).toHaveBeenCalledWith({
        name: "support-agent",
        description: "Handles tickets",
      });
    });
  });

  it("prefills and submits edit values", async () => {
    const user = userEvent.setup();
    const selected = {
      id: "agent-1",
      workspaceId: "ws-1",
      name: "old-name",
      description: "old description",
      createdAt: new Date(),
      updatedAt: new Date(),
      key: null,
    };
    const context = makeAgentContext({
      action: "update",
      selectedAgent: selected,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<UpsertAgentModal />);
    const nameInput = screen.getByLabelText("Name");
    await waitFor(() => {
      expect(nameInput).toHaveValue("old-name");
    });
    await user.clear(nameInput);
    await user.type(nameInput, "new-name");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => {
      expect(context.updateMutation.mutate).toHaveBeenCalledWith({
        id: "agent-1",
        name: "new-name",
        description: "old description",
      });
    });
  });

  it("cancels and resets state", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({ action: "create" });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<UpsertAgentModal />);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(context.setAction).toHaveBeenCalledWith(null);
    expect(context.setSelectedAgent).toHaveBeenCalledWith(null);
  });
});
