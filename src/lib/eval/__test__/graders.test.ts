import { describe, expect, it } from "vitest";

import { gradeCase } from "@/lib/eval/graders";

describe("eval graders", () => {
  it("exact trims both sides", () => {
    expect(
      gradeCase({ grader: "exact", actual: "  hello \n", expected: "hello" }),
    ).toEqual({ passed: true, reason: null });
    expect(
      gradeCase({ grader: "exact", actual: "hello!", expected: "hello" }),
    ).toMatchObject({ passed: false });
  });

  it("contains checks substring", () => {
    expect(
      gradeCase({
        grader: "contains",
        actual: "We can process a refund within 30 days.",
        expected: "refund within 30 days",
      }),
    ).toEqual({ passed: true, reason: null });
    expect(
      gradeCase({ grader: "contains", actual: "no", expected: "yes" }),
    ).toMatchObject({ passed: false });
  });

  it("not_contains inverts substring", () => {
    expect(
      gradeCase({
        grader: "not_contains",
        actual: "I can help with that request.",
        expected: "cannot help",
      }),
    ).toEqual({ passed: true, reason: null });
    expect(
      gradeCase({
        grader: "not_contains",
        actual: "I cannot help with that",
        expected: "cannot help",
      }),
    ).toMatchObject({ passed: false });
  });

  it("json_field resolves dot paths, arrays and deep equality", () => {
    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"verdict": true}',
        expected: "true",
        graderConfig: { path: "verdict" },
      }),
    ).toEqual({ passed: true, reason: null });

    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"items":[{"ok":true,"tags":["a","b"]}]}',
        expected: '"b"',
        graderConfig: { path: "items.0.tags.1" },
      }),
    ).toEqual({ passed: true, reason: null });

    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"a":1,"b":2}',
        expected: '{"b":2,"a":1}',
        graderConfig: { path: "" },
      }),
    ).toMatchObject({ passed: false });

    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"a":1,"b":2}',
        expected: '{"b":2,"a":1}',
        graderConfig: { path: "." },
      }),
    ).toMatchObject({ passed: false });

    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"a":{"b":1}}',
        expected: '{"b":1}',
        graderConfig: { path: "a" },
      }),
    ).toEqual({ passed: true, reason: null });

    expect(
      gradeCase({
        grader: "json_field",
        actual: '{"verdict": false}',
        expected: "true",
        graderConfig: { path: "verdict" },
      }),
    ).toMatchObject({ passed: false });
  });

  it("json_field fails with a reason on invalid JSON or missing paths", () => {
    const invalidActual = gradeCase({
      grader: "json_field",
      actual: "not json",
      expected: "true",
      graderConfig: { path: "verdict" },
    });
    expect(invalidActual.passed).toBe(false);
    expect(invalidActual.reason).toMatch(/valid JSON/i);

    const invalidExpected = gradeCase({
      grader: "json_field",
      actual: '{"verdict":true}',
      expected: "not-json",
      graderConfig: { path: "verdict" },
    });
    expect(invalidExpected.passed).toBe(false);

    const missingPath = gradeCase({
      grader: "json_field",
      actual: '{"other":true}',
      expected: "true",
      graderConfig: { path: "verdict" },
    });
    expect(missingPath.passed).toBe(false);
    expect(missingPath.reason).toMatch(/verdict/);

    const noPath = gradeCase({
      grader: "json_field",
      actual: '{"verdict":true}',
      expected: "true",
      graderConfig: {},
    });
    expect(noPath.passed).toBe(false);
    expect(noPath.reason).toMatch(/path/i);
  });
});
