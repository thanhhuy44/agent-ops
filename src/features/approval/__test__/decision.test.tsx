import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as ContextModule from "../context";
import { DecisionModal } from "../modals/decision";
import { makeApprovalContext, samplePendingApproval } from "./fixtures";

describe("DecisionModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing when closed", () => {
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext(),
    );
    const { container } = render(<DecisionModal />);
    expect(container).toBeEmptyDOMElement();
  });

  it("submits an approval with an optional reason", async () => {
    const user = userEvent.setup();
    const context = makeApprovalContext({
      action: "approve",
      selectedApproval: samplePendingApproval,
    });
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(context);

    render(<DecisionModal />);
    expect(
      screen.getByRole("dialog", { name: "Approve tool call" }),
    ).toBeInTheDocument();
    expect(screen.getByText("send_email")).toBeInTheDocument();
    expect(screen.getByText(/"refund"/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/reason/i), "  Looks safe  ");
    await user.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => {
      expect(context.decideMutation.mutate).toHaveBeenCalledWith({
        id: "approval-1",
        decision: "approved",
        reason: "Looks safe",
      });
    });
  });

  it("submits a rejection without a reason and disables while pending", async () => {
    const user = userEvent.setup();
    const context = makeApprovalContext({
      action: "reject",
      selectedApproval: samplePendingApproval,
    });
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(context);

    render(<DecisionModal />);
    await user.click(screen.getByRole("button", { name: "Reject" }));
    await waitFor(() => {
      expect(context.decideMutation.mutate).toHaveBeenCalledWith({
        id: "approval-1",
        decision: "rejected",
        reason: undefined,
      });
    });
  });

  it("validates reason length and supports cancel", async () => {
    const user = userEvent.setup();
    const context = makeApprovalContext({
      action: "approve",
      selectedApproval: samplePendingApproval,
    });
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(context);

    render(<DecisionModal />);
    const reason = screen.getByLabelText(/reason/i);
    await user.click(reason);
    await user.paste("x".repeat(501));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(
      await screen.findByText("Reason must be 500 characters or fewer"),
    ).toBeInTheDocument();
    expect(context.decideMutation.mutate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(context.setAction).toHaveBeenCalledWith(null);
    expect(context.setSelectedApproval).toHaveBeenCalledWith(null);
  });
});
