import { describe, expect, it } from "vitest";

import { compareEvalRuns, formatDeltaPp } from "@/lib/eval/compare";

describe("eval comparison math", () => {
  it("computes regression delta in percentage points", () => {
    const result = compareEvalRuns(
      { passCount: 3, total: 4, isBaseline: false, status: "completed" },
      { passCount: 4, total: 4, isBaseline: true, status: "completed" },
    );
    expect(result.deltaPp).toBe(-25);
    expect(result.regression).toBe(true);
    expect(result.improved).toBe(false);
    expect(result.matches).toBe(false);
    expect(result.label).toBe("Regression");
    expect(formatDeltaPp(result.deltaPp)).toBe("-25.0pp");
  });

  it("computes improvement and matching baselines", () => {
    const improved = compareEvalRuns(
      { passCount: 4, total: 4, isBaseline: false, status: "completed" },
      { passCount: 2, total: 4, isBaseline: true, status: "completed" },
    );
    expect(improved.deltaPp).toBe(50);
    expect(improved.improved).toBe(true);
    expect(improved.regression).toBe(false);
    expect(improved.label).toBe("Improved");
    expect(formatDeltaPp(improved.deltaPp)).toBe("+50.0pp");

    const matching = compareEvalRuns(
      { passCount: 4, total: 4, isBaseline: false, status: "completed" },
      { passCount: 4, total: 4, isBaseline: true, status: "completed" },
    );
    expect(matching.deltaPp).toBe(0);
    expect(matching.matches).toBe(true);
    expect(matching.label).toBe("Matches baseline");
    expect(formatDeltaPp(matching.deltaPp)).toBe("0.0pp");
  });

  it("handles missing baselines and baseline runs", () => {
    const noBaseline = compareEvalRuns(
      { passCount: 3, total: 4, isBaseline: false, status: "completed" },
      null,
    );
    expect(noBaseline.label).toBe("No baseline set");
    expect(noBaseline.regression).toBe(false);
    expect(noBaseline.deltaPp).toBeNull();

    const isBaseline = compareEvalRuns(
      { passCount: 4, total: 4, isBaseline: true, status: "completed" },
      { passCount: 1, total: 4, isBaseline: true, status: "completed" },
    );
    expect(isBaseline.label).toBe("Baseline");
    expect(isBaseline.regression).toBe(false);
    expect(isBaseline.deltaPp).toBeNull();
  });

  it("rounds to one decimal place and handles zero totals", () => {
    const rounded = compareEvalRuns(
      { passCount: 1, total: 3, isBaseline: false, status: "completed" },
      { passCount: 1, total: 4, isBaseline: true, status: "completed" },
    );
    expect(rounded.deltaPp).toBe(8.3);

    const zero = compareEvalRuns(
      { passCount: 0, total: 0, isBaseline: false, status: "completed" },
      { passCount: 0, total: 0, isBaseline: true, status: "completed" },
    );
    expect(zero.deltaPp).toBe(0);
    expect(formatDeltaPp(null)).toBe("");
  });
});
