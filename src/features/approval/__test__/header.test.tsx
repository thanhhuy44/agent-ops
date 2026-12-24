import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ApprovalHeader } from "../components/header";

describe("ApprovalHeader", () => {
  it("renders title and description", () => {
    render(<ApprovalHeader />);
    expect(
      screen.getByRole("heading", { name: "Approvals" }),
    ).toBeInTheDocument();
  });
});
