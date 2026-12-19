// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseDecimal } from "./decimal";

describe("parseDecimal", () => {
  it.each<[string, unknown]>([
    ["", { status: "empty" }],
    ...["-", "+", ",", ".", "-.", "12,", "0."].map((raw): [string, unknown] => [
      raw,
      { status: "incomplete" },
    ]),
    ["0", { status: "valid", decimal: "0" }],
    ["-0,00", { status: "valid", decimal: "-0.00" }],
    ["-12,50", { status: "valid", decimal: "-12.50" }],
    ["+0012.50", { status: "valid", decimal: "12.50" }],
    [",5", { status: "valid", decimal: "0.5" }],
    ["-.25", { status: "valid", decimal: "-0.25" }],
    [
      "999999999999999999999,99",
      { status: "valid", decimal: "999999999999999999999.99" },
    ],
    ["1,234", { status: "invalid", reason: "precision" }],
    ["0.000", { status: "invalid", reason: "precision" }],
    ...[
      "1.000,50",
      "1,2.3",
      "1e2",
      " 12",
      "12 ",
      "NaN",
      "--1",
      "€12",
      "12%",
    ].map((raw): [string, unknown] => [
      raw,
      { status: "invalid", reason: "format" },
    ]),
  ])("parses %j without silently coercing it", (raw, expected) => {
    expect(parseDecimal(raw as string)).toEqual(expected);
  });

  it("applies exact inclusive decimal bounds, including negative fractions and large amounts", () => {
    const limits = { min: "-0.25", max: "0.25" };
    expect(parseDecimal("-0,25", limits)).toEqual({
      status: "valid",
      decimal: "-0.25",
    });
    expect(parseDecimal("0.25", limits)).toEqual({
      status: "valid",
      decimal: "0.25",
    });
    expect(parseDecimal("-0.26", limits)).toEqual({
      status: "invalid",
      reason: "min",
    });
    expect(parseDecimal("0,26", limits)).toEqual({
      status: "invalid",
      reason: "max",
    });
    expect(parseDecimal("-0", { min: "0", max: "0" })).toEqual({
      status: "valid",
      decimal: "-0",
    });
    expect(
      parseDecimal("9007199254740992,02", { max: "9007199254740992.01" }),
    ).toEqual({ status: "invalid", reason: "max" });
  });

  it("keeps sign policy separate from range and validates consumer configuration", () => {
    for (const raw of ["-", "-0", "-0,00", "-1"]) {
      expect(parseDecimal(raw, { allowNegative: false })).toEqual({
        status: "invalid",
        reason: "negative",
      });
    }
    expect(parseDecimal("0", { allowNegative: false })).toEqual({
      status: "valid",
      decimal: "0",
    });
    for (const min of ["1,5", "", "NaN", "0.001"])
      expect(() => parseDecimal("", { min })).toThrow();
    expect(() => parseDecimal("1", { min: "2", max: "1" })).toThrow();
  });
});
