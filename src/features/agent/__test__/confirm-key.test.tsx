import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ContextModule from "../context";
import { AgentConfirmModal } from "../modals/confirm";
import { ApiKeyRevealModal } from "../modals/key-reveal";
import { makeAgentContext } from "./fixtures";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const agent = {
  id: "agent-1",
  workspaceId: "ws-1",
  name: "support-agent",
  description: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  key: null,
};

describe("AgentConfirmModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("confirms delete", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({
      action: "delete",
      selectedAgent: agent,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentConfirmModal />);
    expect(
      screen.getByRole("dialog", { name: "Delete agent" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete agent" }));
    expect(context.deleteMutation.mutate).toHaveBeenCalledWith({
      id: "agent-1",
    });
  });

  it("confirms rotate", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext({
      action: "rotate",
      selectedAgent: agent,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentConfirmModal />);
    await user.click(screen.getByRole("button", { name: "Rotate key" }));
    expect(context.rotateKeyMutation.mutate).toHaveBeenCalledWith({
      id: "agent-1",
    });
  });

  it("confirms revoke and disables while pending", () => {
    const context = makeAgentContext({
      action: "revoke",
      selectedAgent: agent,
      revokeKeyMutation: { mutate: vi.fn(), isPending: true } as never,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentConfirmModal />);
    expect(screen.getByRole("button", { name: "Revoking..." })).toBeDisabled();
  });
});

describe("ApiKeyRevealModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing unless show-key is active", () => {
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(
      makeAgentContext({ action: null, revealedApiKey: "aok_secret" }),
    );
    const { container } = render(<ApiKeyRevealModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the key once, copies it, and closes", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const context = makeAgentContext({
      action: "show-key",
      revealedApiKey: "aok_secret_key_value_1234567890",
      selectedAgent: agent,
    });
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<ApiKeyRevealModal />);
    expect(screen.getByTestId("revealed-api-key")).toHaveTextContent(
      "aok_secret_key_value_1234567890",
    );

    await user.click(screen.getByRole("button", { name: /copy/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith("aok_secret_key_value_1234567890");
      expect(toast.success).toHaveBeenCalledWith("API key copied");
    });

    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(context.setRevealedApiKey).toHaveBeenCalledWith(null);
    expect(context.setAction).toHaveBeenCalledWith(null);
  });
});
