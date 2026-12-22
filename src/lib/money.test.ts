// @vitest-environment node
import { expect, it } from "vitest";
import { hundredths } from "./decimal";
import {
  centsDecimal,
  parseMoney,
  percentageBasisPoints,
  percentageForWrite,
  roundedRate,
} from "./money";

it("keeps signed edits exact while normalizing zero as money", () => {
  expect(parseMoney("-0,00")).toBe(BigInt(0));
  expect(parseMoney("-.05")).toBe(BigInt(-5));
  expect(centsDecimal(BigInt(-5))).toBe("-0.05");
  expect(centsDecimal(hundredths("-9007199254740993.0700"))).toBe(
    "-9007199254740993.07",
  );
  expect(parseMoney("1.000")).toBeNull();
  expect(parseMoney("+")).toBeNull();
});

it("rejects malformed or inexact wire values without rounding them", () => {
  for (const value of [1, null, "", "1,", "1,23", "1.23001", "1e2", "1."]) {
    expect(() => hundredths(value)).toThrow();
  }
});

it("converts inclusive percentage bounds and fractional percentages to integer basis points", () => {
  expect(percentageBasisPoints("-0.00")).toBe(0);
  expect(percentageBasisPoints("100.000")).toBe(10000);
  expect(percentageBasisPoints("0.29")).toBe(29);
  expect(percentageForWrite(29)).toBe(0.29);
  expect(roundedRate(BigInt(-5), 10000)).toBe(BigInt(-5));
  for (const rate of ["100.01", "-0.01", "0.001"])
    expect(() => percentageBasisPoints(rate)).toThrow();
  for (const rate of [-1, 10001, 0.1, NaN])
    expect(() => roundedRate(BigInt(1), rate)).toThrow();
});
