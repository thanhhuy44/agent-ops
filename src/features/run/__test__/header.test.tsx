import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RunHeader } from "../components/header";

describe("RunHeader", () => {
  it("renders title and description", () => {
    render(<RunHeader />);
    expect(screen.getByRole("heading", { name: "Runs" })).toBeInTheDocument();
    expect(
      screen.getByText(/watch agent runs, tool calls, token usage and cost/i),
    ).toBeInTheDocument();
  });
});
