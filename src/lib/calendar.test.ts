// @vitest-environment node
import { expect, it } from "vitest";
import {
  adjacentMonthlyPeriod,
  dayFirst,
  isCalendarDate,
  madridDate,
  monthBounds,
  parseDayFirst,
} from "./calendar";

it("round-trips real calendar days without time-zone conversions", () => {
  for (const day of [
    "0001-01-01",
    "2000-02-29",
    "2024-02-29",
    "2026-03-29",
    "9999-12-31",
  ] as const) {
    expect(isCalendarDate(day)).toBe(true);
    expect(parseDayFirst(dayFirst(day))).toBe(day);
  }
  for (const day of [
    "0000-01-01",
    "1900-02-29",
    "2026-02-29",
    "2026-04-31",
    "2026-00-01",
    "2026-02-00",
    "10000-01-01",
    "2026-1-01",
    null,
  ])
    expect(isCalendarDate(day)).toBe(false);
});

it("uses the Madrid day when a western timezone is still in the previous month", () => {
  expect(madridDate(new Date("2026-06-30T15:59:59-06:00"))).toBe("2026-06-30");
  expect(madridDate(new Date("2026-06-30T16:00:00-06:00"))).toBe("2026-07-01");
});

it("rolls periods across years while keeping the exclusive database endpoint", () => {
  const december = { year: 2026, month: 12 };
  const january = { year: 2027, month: 1 };
  expect(adjacentMonthlyPeriod(december, 1)).toEqual(january);
  expect(adjacentMonthlyPeriod(january, -1)).toEqual(december);
  expect(adjacentMonthlyPeriod({ year: 1, month: 1 }, -1)).toBeNull();
  expect(adjacentMonthlyPeriod({ year: 9999, month: 12 }, 1)).toBeNull();
  expect(monthBounds({ year: 9999, month: 12 })).toEqual({
    start: "9999-12-01",
    end: "10000-01-01",
  });
});
