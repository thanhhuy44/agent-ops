export interface EvalRunLike {
  passCount: number;
  total: number;
  isBaseline?: boolean;
  status?: string;
}

export interface EvalComparison {
  status: "baseline" | "no_baseline" | "compared";
  label:
    | "Baseline"
    | "No baseline set"
    | "Regression"
    | "Improved"
    | "Matches baseline";
  currentRate: number;
  baselineRate: number | null;
  deltaPp: number | null;
  regression: boolean;
  improved: boolean;
  matches: boolean;
}

export const passRate = (passCount: number, total: number): number =>
  total > 0 ? passCount / total : 0;

export const compareEvalRuns = (
  current: EvalRunLike,
  baseline: EvalRunLike | null,
): EvalComparison => {
  const currentRate = passRate(current.passCount, current.total);

  if (current.isBaseline) {
    return {
      status: "baseline",
      label: "Baseline",
      currentRate,
      baselineRate: null,
      deltaPp: null,
      regression: false,
      improved: false,
      matches: false,
    };
  }

  if (!baseline) {
    return {
      status: "no_baseline",
      label: "No baseline set",
      currentRate,
      baselineRate: null,
      deltaPp: null,
      regression: false,
      improved: false,
      matches: false,
    };
  }

  const baselineRate = passRate(baseline.passCount, baseline.total);
  const deltaPp = Math.round((currentRate - baselineRate) * 100 * 10) / 10;
  const regression = currentRate < baselineRate;
  const improved = currentRate > baselineRate;
  const matches = currentRate === baselineRate;

  return {
    status: "compared",
    label: regression
      ? "Regression"
      : improved
        ? "Improved"
        : "Matches baseline",
    currentRate,
    baselineRate,
    deltaPp,
    regression,
    improved,
    matches,
  };
};

export const formatDeltaPp = (deltaPp: number | null): string => {
  if (deltaPp === null) {
    return "";
  }
  const sign = deltaPp > 0 ? "+" : "";
  return `${sign}${deltaPp.toFixed(1)}pp`;
};
