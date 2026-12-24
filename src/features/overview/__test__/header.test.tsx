import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { OverviewHeader } from "../components/header";

describe("OverviewHeader", () => {
  it("renders title", () => {
    render(<OverviewHeader />);
    expect(
      screen.getByRole("heading", { name: "Overview" }),
    ).toBeInTheDocument();
  });
});
