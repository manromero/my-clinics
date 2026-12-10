import { describe, expect, it } from "vitest";
import { monthlyMeasures } from "./monthly-measures";

describe("saved monthly measures", () => {
  it.each([
    ["10000", "8500", "-15,00", true],
    ["-10000", "-8500", "15,00", false],
    ["0", "0", "0,00", false],
    ["10000", "9000", "-10,00", true],
  ] as const)(
    "derives the adjustment from saved gross %s and net %s cents",
    (grossCents, netCents, adjustment, negative) => {
      const measures = monthlyMeasures({
        priceCents: grossCents,
        grossCents,
        netCents,
        rowCount: 1,
      });
      expect(measures[2].value).toContain(adjustment);
      expect(measures[2].negative).toBe(negative);
      expect(measures.map(({ value }) => value)).toEqual(
        monthlyMeasures({
          priceCents: BigInt(grossCents),
          grossCents: BigInt(grossCents),
          netCents: BigInt(netCents),
          rowCount: 1,
        }).map(({ value }) => value),
      );
    },
  );
});
