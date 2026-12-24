import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RunFilter } from "../components/filter";
import * as ContextModule from "../context";
import { makeRunContext } from "./fixtures";

const mockNavigate = vi.fn();
let currentSearch: {
  page: number;
  limit: number;
  q?: string;
  status?: string;
  agentId?: string;
} = { page: 1, limit: 20 };

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => currentSearch,
  useNavigate: () => mockNavigate,
}));

describe("RunFilter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentSearch = { page: 1, limit: 20 };
    vi.spyOn(ContextModule, "useRunContext").mockReturnValue(
      makeRunContext({
        agents: [{ id: "agent-1", name: "support-agent" }],
      }),
    );
  });

  it("debounces external ID search into the URL", async () => {
    const user = userEvent.setup();
    render(<RunFilter />);

    await user.type(screen.getByLabelText("Search runs"), "order-9");
    await waitFor(
      () => {
        expect(mockNavigate).toHaveBeenCalledWith({
          search: expect.objectContaining({ q: "order-9", page: 1 }),
        });
      },
      { timeout: 1500 },
    );
  });

  it("shows reset when filters are active and clears them", async () => {
    const user = userEvent.setup();
    currentSearch = {
      page: 2,
      limit: 20,
      q: "order-1",
      status: "failed",
      agentId: "agent-1",
    };
    render(<RunFilter />);

    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(mockNavigate).toHaveBeenCalledWith({
      search: expect.objectContaining({
        q: undefined,
        status: undefined,
        agentId: undefined,
        page: 1,
      }),
    });
  });
});
