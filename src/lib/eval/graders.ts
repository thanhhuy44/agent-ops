export type EvalGraderName =
  "exact" | "contains" | "not_contains" | "json_field";

export interface GradeInput {
  grader: EvalGraderName;
  actual: string;
  expected: string;
  graderConfig?: Record<string, unknown>;
}

export interface GradeResult {
  passed: boolean;
  reason: string | null;
}

const deepEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) {
    return true;
  }
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null
  ) {
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  const aRecord = a as Record<string, unknown>;
  const bRecord = b as Record<string, unknown>;
  const aKeys = Object.keys(aRecord);
  const bKeys = Object.keys(bRecord);
  if (aKeys.length !== bKeys.length) {
    return false;
  }
  return aKeys.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(bRecord, key) &&
      deepEqual(aRecord[key], bRecord[key]),
  );
};

interface PathResult {
  found: boolean;
  value?: unknown;
}

export const resolveDotPath = (value: unknown, path: string): PathResult => {
  if (path.length === 0) {
    return { found: false };
  }
  const segments = path.split(".");
  let current: unknown = value;
  for (const segment of segments) {
    if (segment.length === 0) {
      return { found: false };
    }
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) {
        return { found: false };
      }
      current = current[index];
      continue;
    }
    if (typeof current !== "object" || current === null) {
      return { found: false };
    }
    const record = current as Record<string, unknown>;
    if (!Object.prototype.hasOwnProperty.call(record, segment)) {
      return { found: false };
    }
    current = record[segment];
  }
  return { found: true, value: current };
};

export const gradeCase = (input: GradeInput): GradeResult => {
  const { grader, actual, expected } = input;
  switch (grader) {
    case "exact": {
      if (actual.trim() === expected.trim()) {
        return { passed: true, reason: null };
      }
      return {
        passed: false,
        reason: `Exact match failed: expected "${expected}"`,
      };
    }
    case "contains": {
      if (actual.includes(expected)) {
        return { passed: true, reason: null };
      }
      return {
        passed: false,
        reason: `Output does not contain "${expected}"`,
      };
    }
    case "not_contains": {
      if (!actual.includes(expected)) {
        return { passed: true, reason: null };
      }
      return {
        passed: false,
        reason: `Output must not contain "${expected}"`,
      };
    }
    case "json_field": {
      let parsedActual: unknown;
      try {
        parsedActual = JSON.parse(actual);
      } catch {
        return { passed: false, reason: "Actual output is not valid JSON" };
      }
      let parsedExpected: unknown;
      try {
        parsedExpected = JSON.parse(expected);
      } catch {
        return { passed: false, reason: "Expected value is not valid JSON" };
      }
      const path =
        typeof input.graderConfig?.path === "string"
          ? input.graderConfig.path
          : "";
      if (path.length === 0) {
        return {
          passed: false,
          reason: "json_field grader requires graderConfig.path",
        };
      }
      const resolved = resolveDotPath(parsedActual, path);
      if (!resolved.found) {
        return {
          passed: false,
          reason: `Path "${path}" was not found in actual JSON output`,
        };
      }
      if (deepEqual(resolved.value, parsedExpected)) {
        return { passed: true, reason: null };
      }
      return {
        passed: false,
        reason: `Value at "${path}" did not deep-equal the expected JSON value`,
      };
    }
    default:
      return { passed: false, reason: `Unknown grader: ${String(grader)}` };
  }
};
