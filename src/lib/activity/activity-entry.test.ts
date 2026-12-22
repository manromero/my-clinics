// @vitest-environment node

import { clinicId, activityId } from "@/testing/identifiers";
import type { ActivityRow } from "./activity";
import { describe, expect, it } from "vitest";
import {
  activityEarnings,
  initialActivityFields,
  evaluateActivity,
  parseActivityDraft,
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

describe("draft defaults and historical rates", () => {
  const clinics = [
    {
      id: clinicId("1"),
      name: "Centro",
      active: true,
      percentageBasisPoints: 2500,
    },
    {
      id: clinicId("2"),
      name: "Norte",
      active: true,
      percentageBasisPoints: 3000,
    },
    {
      id: clinicId("3"),
      name: "Sur",
      active: false,
      percentageBasisPoints: 4000,
    },
  ];
  const context = {
    clinics,
    scope: { year: 2026, month: 12, clinicId: "1" },
    lastEntered: "2026-12-03" as const,
  };
  const row: ActivityRow = {
    id: activityId("1"),
    clinicId: clinicId("1"),
    date: "2026-12-01",
    description: null,
    priceCents: BigInt(1000),
    grossCents: BigInt(200),
    netCents: BigInt(180),
    calculationMode: "percentage",
    appliedPercentageBasisPoints: 2000,
    appliedIrpfBasisPoints: 1000,
  };

  it("uses the last active choice before the filter and only applies the initial IRPF to new rows", () => {
    const fields = initialActivityFields({
      ...context,
      lastCreatedClinicId: "2",
    });
    expect(fields).toMatchObject({ date: "2026-12-03", clinicId: "2" });
    expect(
      initialActivityFields({ ...context, lastCreatedClinicId: "3" }).clinicId,
    ).toBe("1");
    const created = evaluateActivity({ ...fields, price: "10" }, context);
    expect(created).toMatchObject({
      percentage: 3000,
      irpf: 1500,
      earnings: { grossCents: BigInt(300), netCents: BigInt(255) },
    });
    expect(parseActivityDraft(created.draft, "2026-12")).toMatchObject({
      price: BigInt(1000),
      direct: null,
    });
    expect(
      evaluateActivity({ ...fields, date: "2027-01-01", price: "0" }, context)
        .draft,
    ).toBeNull();
  });

  it("keeps historical rates on ordinary edits, switching only the percentage on reassignment", () => {
    const editing = { ...context, row };
    const fields = {
      ...initialActivityFields(editing),
      date: "2027-01-02",
      description: "  Test  ",
      price: "-10",
    };
    expect(evaluateActivity(fields, editing)).toMatchObject({
      percentage: 2000,
      irpf: 1000,
      draft: { date: "2027-01-02", description: "Test" },
      earnings: { grossCents: BigInt(-200), netCents: BigInt(-180) },
    });
    expect(
      evaluateActivity({ ...fields, clinicId: "2" }, editing),
    ).toMatchObject({
      percentage: 3000,
      irpf: 1000,
      earnings: { grossCents: BigInt(-300), netCents: BigInt(-270) },
    });
    const direct = {
      ...editing,
      row: { ...row, calculationMode: "direct" as const },
    };
    expect(
      evaluateActivity(
        { ...initialActivityFields(direct), clinicId: "2" },
        direct,
      ),
    ).toMatchObject({
      percentage: 3000,
      irpf: 1000,
      draft: { directCents: "200" },
      earnings: { netCents: BigInt(180) },
    });
  });

  it("allows an inactive clinic only on its own historical rows", () => {
    const fields = {
      ...initialActivityFields(context),
      price: "1",
      clinicId: "3",
    };
    expect(evaluateActivity(fields, context).draft).toBeNull();
    expect(evaluateActivity(fields, { ...context, row }).draft).toBeNull();
    expect(
      evaluateActivity(fields, {
        ...context,
        row: { ...row, clinicId: clinicId("3") },
      }).draft?.clinicId,
    ).toBe("3");
  });
});
