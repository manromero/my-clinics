import { describe, expect, it } from "vitest";
import {
  activityEarnings,
  deserializeActivityCents,
  newActivityDate,
  parseActivityAmount,
} from "./activity-entry";

describe("activity entries", () => {
  it.each([
    // The signed 10% ties, zero and direct entries in supabase/tests/30-activity.sql.
    ["-5", null, 1000, "-1", "-1"],
    ["5", null, 1000, "1", "1"],
    ["-2501", "-10", 1000, "-10", "-9"],
    ["900719925474099301", "10", 1000, "10", "9"],
    ["0", "0", 1000, "0", "0"],
    ["1000", null, 2000, "200", "170"],
    ["1000", null, 2500, "250", "213"],
    ["1000", "300", 2000, "300", "255"],
    ["-1000", null, 2000, "-200", "-170"],
    ["-1000", "-1000", 2000, "-1000", "-850"],
  ] as const)(
    "previews price %s, direct earnings %s and rate %i basis points at 15% IRPF",
    (price, direct, rate, grossCents, netCents) => {
      expect(
        activityEarnings(
          BigInt(price),
          direct === null ? null : BigInt(direct),
          rate,
          1500,
        ),
      ).toEqual({
        grossCents: BigInt(grossCents),
        netCents: BigInt(netCents),
      });
    },
  );

  it("uses Madrid's date at a month boundary and only reuses a date in the requested month", () => {
    const now = new Date("2026-10-31T23:30:00Z");
    expect(newActivityDate({ year: 2026, month: 11 }, undefined, now)).toBe(
      "2026-11-01",
    );
    expect(newActivityDate({ year: 2026, month: 10 }, undefined, now)).toBe("");
    expect(newActivityDate({ year: 2026, month: 10 }, "2026-10-08", now)).toBe(
      "2026-10-08",
    );
    expect(newActivityDate({ year: 2026, month: 11 }, "2026-10-08", now)).toBe(
      "2026-11-01",
    );
  });

  it("accepts signed cents and explicit zero without passing through a floating point number", () => {
    expect(parseActivityAmount("-,05")).toBe(BigInt("-5"));
    expect(parseActivityAmount("+0.00")).toBe(BigInt("0"));
    expect(parseActivityAmount("1,005")).toBeNull();
    expect(parseActivityAmount("-0,")).toBeNull();
    expect(parseActivityAmount("9007199254740993,57")).toBe(
      BigInt("900719925474099357"),
    );
  });

  it("applies the SQL per-entry limit to signed decimals and serialized cents only", () => {
    const max = "9".repeat(131053);
    const cents = BigInt("-" + max + "99");
    expect(parseActivityAmount("-" + max + ",99")).toBe(cents);
    expect(deserializeActivityCents(cents.toString())).toBe(cents);
    expect(parseActivityAmount("1" + max)).toBeNull();
    expect(deserializeActivityCents("-1" + max + "00")).toBeNull();
    for (const invalid of ["01", "1.5", "+10", "0x10", 0, " "])
      expect(deserializeActivityCents(invalid)).toBeNull();
  });

  it("rounds signed gross half-cents before calculating net and rounds negative net half-cents away from zero", () => {
    expect(activityEarnings(BigInt(-5), null, 5000, 1500)).toEqual({
      grossCents: BigInt(-3),
      netCents: BigInt(-3),
    });
    expect(activityEarnings(BigInt(5), null, 5000, 1500)).toEqual({
      grossCents: BigInt(3),
      netCents: BigInt(3),
    });
    expect(activityEarnings(BigInt(-1000), BigInt("-10"), 5000, 1500)).toEqual({
      grossCents: BigInt(-10),
      netCents: BigInt(-9),
    });
    expect(activityEarnings(BigInt(-1000), BigInt("0"), 5000, 1500)).toEqual({
      grossCents: BigInt(0),
      netCents: BigInt(0),
    });
  });
});
