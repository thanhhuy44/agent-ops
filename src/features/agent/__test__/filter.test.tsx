import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AgentFilter } from "../components/filter";

const mockNavigate = vi.fn();
let currentSearch: { page: number; limit: number; q?: string } = {
  page: 1,
  limit: 20,
};

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => currentSearch,
  useNavigate: () => mockNavigate,
}));

describe("AgentFilter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
  });

  it("debounces search input into the URL and resets page", async () => {
    const user = userEvent.setup();
    render(<AgentFilter />);

    await user.type(screen.getByLabelText("Search agents"), "support");
    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith({
          search: expect.objectContaining({
            q: "support",
            page: 1,
          }),
        });
      },
      { timeout: 1500 },
    );
  });

  it("shows reset when a query exists and clears it", async () => {
    const user = userEvent.setup();
    currentSearch = { page: 2, limit: 20, q: "support" };
    render(<AgentFilter />);

    expect(screen.getByLabelText("Search agents")).toHaveValue("support");
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({ q: undefined, page: 1 }),
    });
  });
});
