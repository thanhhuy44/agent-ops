import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AgentHeader } from "../components/header";
import * as ContextModule from "../context";
import { makeAgentContext } from "./fixtures";

describe("AgentHeader", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders title and opens create modal", async () => {
    const user = userEvent.setup();
    const context = makeAgentContext();
    vi.spyOn(ContextModule, "useAgentContext").mockReturnValue(context);

    render(<AgentHeader />);
    expect(screen.getByRole("heading", { name: "Agents" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /create agent/i }));
    expect(context.setSelectedAgent).toHaveBeenCalledWith(null);
    expect(context.setAction).toHaveBeenCalledWith("create");
  });
});
