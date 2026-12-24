import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApprovalTabs } from "../components/tabs";
import * as ContextModule from "../context";
import { makeApprovalContext } from "./fixtures";

const mockNavigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useSearch: () => ({ tab: "pending", page: 1, limit: 20 }),
  useNavigate: () => mockNavigate,
}));

describe("ApprovalTabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("marks the active tab and navigates to history", async () => {
    const user = userEvent.setup();
    vi.spyOn(ContextModule, "useApprovalContext").mockReturnValue(
      makeApprovalContext({ tab: "pending" }),
    );

    render(<ApprovalTabs />);
    expect(screen.getByRole("tab", { name: "Pending" })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    await user.click(screen.getByRole("tab", { name: "History" }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ tab: "history", page: 1 }),
    });
  });
});
