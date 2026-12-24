import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  makeEvalDetailContext,
  sampleCases,
  sampleSuite,
} from "../__test__/fixtures";
import * as DetailContextModule from "../context/detail";
import { DeleteCaseModal } from "../modals/delete-case";
import { EditSuiteModal } from "../modals/edit-suite";
import { UpsertCaseModal } from "../modals/upsert-case";

describe("Eval detail modals", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("upsert case modal validates, creates, edits and cancels", async () => {
    const user = userEvent.setup();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({ action: "create-case" }),
    );
    const { rerender } = render(<UpsertCaseModal />);
    await user.click(screen.getByRole("button", { name: "Add case" }));
    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(await screen.findByText("Input is required")).toBeInTheDocument();

    const createContext = makeEvalDetailContext({ action: "create-case" });
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      createContext,
    );
    rerender(<UpsertCaseModal />);
    await user.type(screen.getByLabelText("Name"), "New case");
    const inputField = screen.getByLabelText("Input");
    await user.click(inputField);
    await user.paste('{"mock_output":"ok"}');
    await user.type(screen.getByLabelText("Expected"), "ok");
    await user.click(screen.getByRole("button", { name: "Add case" }));
    await waitFor(() => {
      expect(createContext.upsertCaseMutation.mutate).toHaveBeenCalledWith({
        id: undefined,
        name: "New case",
        input: '{"mock_output":"ok"}',
        expected: "ok",
        grader: "exact",
        graderConfig: {},
      });
    });

    const editContext = makeEvalDetailContext({
      action: "update-case",
      selectedCase: sampleCases[3],
    });
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      editContext,
    );
    rerender(<UpsertCaseModal />);
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveValue("JSON verdict");
    });
    expect(screen.getByLabelText("JSON path")).toHaveValue("verdict");
    await user.clear(screen.getByLabelText("JSON path"));
    await user.click(screen.getByRole("button", { name: "Save case" }));
    expect(
      await screen.findByText("Path is required for json_field"),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("JSON path"), "items.0.ok");
    await user.click(screen.getByRole("button", { name: "Save case" }));
    await waitFor(() => {
      expect(editContext.upsertCaseMutation.mutate).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "case-4",
          grader: "json_field",
          graderConfig: { path: "items.0.ok" },
        }),
      );
    });

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(editContext.setAction).toHaveBeenCalledWith(null);
  });

  it("delete case modal confirms and closes", async () => {
    const user = userEvent.setup();
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      makeEvalDetailContext({ action: null }),
    );
    const { container, rerender } = render(<DeleteCaseModal />);
    expect(container).toBeEmptyDOMElement();

    const context = makeEvalDetailContext({
      action: "delete-case",
      selectedCase: sampleCases[0],
    });
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );
    rerender(<DeleteCaseModal />);
    await user.click(screen.getByRole("button", { name: "Delete case" }));
    expect(context.deleteCaseMutation.mutate).toHaveBeenCalledWith({
      id: "case-1",
    });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(context.setAction).toHaveBeenCalledWith(null);
  });

  it("edit suite modal prefills and submits", async () => {
    const user = userEvent.setup();
    const context = makeEvalDetailContext({ action: "edit-suite" });
    context.suiteQuery = {
      data: {
        ...sampleSuite,
        cases: sampleCases,
        baseline: null,
      },
      isLoading: false,
      isError: false,
    } as never;
    vi.spyOn(DetailContextModule, "useEvalDetailContext").mockReturnValue(
      context,
    );

    render(<EditSuiteModal />);
    await waitFor(() => {
      expect(screen.getByLabelText("Name")).toHaveValue(
        "Support reply quality",
      );
    });
    await user.clear(screen.getByLabelText("System prompt"));
    await user.type(screen.getByLabelText("System prompt"), "Be brief.");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => {
      expect(context.updateSuiteMutation.mutate).toHaveBeenCalledWith({
        name: "Support reply quality",
        description: "Evaluates support replies",
        systemPrompt: "Be brief.",
      });
    });
  });
});
