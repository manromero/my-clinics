import { describe, expect, it } from "vitest";
import {
  initialSignedInHref,
  monthlyNavigationHrefs,
  navigationScope,
  signedInDestination,
  signedInPaths,
} from "./navigation";
import {
  hasCanonicalScope,
  monthlyPeriodFromQuery,
  resolveMonthlyScope,
} from "./monthly-scope/monthly-scope";

const now = new Date("2026-12-31T23:30:00Z");
const madrid = { year: 2027, month: 1 };

describe("signed-in navigation", () => {
  it("opens Activity for the Madrid month regardless of menu order", () => {
    expect(initialSignedInHref(now)).toBe("/activity?year=2027&month=01");
    expect(
      signedInPaths.map((path) => signedInDestination(path)?.label),
    ).toEqual(["Clínicas", "Actividad", "Resumen", "Facturas"]);
  });

  it.each(["/settings", "/login", "/activity-old", "/summary/extra"])(
    "does not recognize %s as an available destination",
    (path) => {
      expect(signedInDestination(path)).toBeUndefined();
    },
  );

  it("carries only the canonical monthly scope and keeps exact clinic IDs", () => {
    const query = new URLSearchParams(
      "year=0001&month=2&clinic=9007199254740993&page=3",
    );
    expect(monthlyNavigationHrefs(navigationScope(query, madrid))).toEqual({
      "/activity": "/activity?year=0001&month=02&clinic=9007199254740993",
      "/summary": "/summary?year=0001&month=02&clinic=9007199254740993",
    });
  });

  it.each([
    ["month=2", { month: "2" }],
    ["year=0000&month=2", { year: "0000", month: "2" }],
    ["year=2025&month=13", { year: "2025", month: "13" }],
    ["year=2025&month=2&month=3", { year: "2025", month: ["2", "3"] }],
    ["year=2025&year=2025&month=2", { year: ["2025", "2025"], month: "2" }],
  ])("uses the same fallback on both sides for %s", (search, query) => {
    expect(monthlyPeriodFromQuery(query, now)).toEqual(madrid);
    expect(
      navigationScope(new URLSearchParams(search + "&clinic=7"), madrid),
    ).toEqual({ ...madrid, clinicId: "7" });
  });

  it.each([
    "clinic=",
    "clinic=07",
    "clinic=9223372036854775808",
    "clinic=7&clinic=8",
  ])("does not forward %s", (search) => {
    expect(
      navigationScope(new URLSearchParams(search), madrid).clinicId,
    ).toBeNull();
  });

  it("requires a canonical period and a single owned clinic or an absent filter", () => {
    const period = { year: "2027", month: "01" };
    const scope = resolveMonthlyScope(madrid, "8", [{ id: "7" }]);
    expect(hasCanonicalScope(period, scope)).toBe(true);
    expect(hasCanonicalScope({ ...period, month: "1" }, scope)).toBe(false);
    for (const clinic of ["8", "", ["7", "7"]]) {
      expect(hasCanonicalScope({ ...period, clinic }, scope)).toBe(false);
    }
    const owned = resolveMonthlyScope(madrid, "7", [{ id: "7" }]);
    expect(hasCanonicalScope({ ...period, clinic: "7" }, owned)).toBe(true);
    expect(hasCanonicalScope(period, owned)).toBe(false);
  });
});
