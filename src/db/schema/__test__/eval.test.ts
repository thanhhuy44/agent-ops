import { describe, expect, it } from "vitest";

import {
  evalCases,
  evalGraderEnum,
  evalResults,
  evalResultStatusEnum,
  evalRuns,
  evalRunStatusEnum,
  evalSuites,
} from "@/db/schema";

describe("eval schema", () => {
  it("defines eval enums", () => {
    expect(evalGraderEnum.enumValues).toEqual([
      "exact",
      "contains",
      "not_contains",
      "json_field",
    ]);
    expect(evalRunStatusEnum.enumValues).toEqual([
      "running",
      "completed",
      "failed",
    ]);
    expect(evalResultStatusEnum.enumValues).toEqual(["pass", "fail"]);
  });

  it("exports eval tables with required columns", () => {
    expect(evalSuites).toBeDefined();
    expect(evalCases).toBeDefined();
    expect(evalRuns).toBeDefined();
    expect(evalResults).toBeDefined();
    expect(Object.keys(evalCases)).toEqual(
      expect.arrayContaining([
        "id",
        "suiteId",
        "name",
        "input",
        "expected",
        "grader",
        "graderConfig",
        "position",
        "createdAt",
      ]),
    );
    expect(Object.keys(evalRuns)).toEqual(
      expect.arrayContaining([
        "id",
        "workspaceId",
        "suiteId",
        "provider",
        "model",
        "systemPrompt",
        "status",
        "passCount",
        "failCount",
        "total",
        "isBaseline",
        "error",
        "startedAt",
        "finishedAt",
      ]),
    );
    expect(Object.keys(evalResults)).toEqual(
      expect.arrayContaining([
        "id",
        "evalRunId",
        "caseId",
        "caseName",
        "input",
        "expected",
        "grader",
        "actualOutput",
        "status",
        "reason",
        "latencyMs",
      ]),
    );
  });
});
