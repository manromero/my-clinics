import {
  madridDateParts,
  monthlyPeriodParams,
  type MonthlyPeriod,
} from "@/lib/calendar";
export {
  monthKey,
  adjacentMonthlyPeriod,
  monthlyPeriodParams,
  type MonthlyPeriod,
} from "@/lib/calendar";

export type MonthlyScope = MonthlyPeriod & { clinicId: string | null };
export type MonthlyQuery = Record<string, string | string[] | undefined>;

const monthFormatter = new Intl.DateTimeFormat("es-ES", {
  month: "long",
  timeZone: "UTC",
});

export function monthName(month: number) {
  return monthFormatter.format(new Date(Date.UTC(2000, month - 1, 1)));
}

export function parseMonthlyPeriod({
  year,
  month,
}: MonthlyQuery): MonthlyPeriod | null {
  if (
    typeof year === "string" &&
    /^[0-9]{4}$/.test(year) &&
    year !== "0000" &&
    typeof month === "string" &&
    /^(0?[1-9]|1[0-2])$/.test(month)
  ) {
    return { year: Number(year), month: Number(month) };
  }

  return null;
}

export function madridPeriod(now = new Date()): MonthlyPeriod {
  const { year: madridYear, month: madridMonth } = madridDateParts(now);
  return { year: madridYear, month: madridMonth };
}

// Treat year and month as a pair, including when either is repeated.
export function monthlyPeriodFromQuery(query: MonthlyQuery, now = new Date()) {
  return parseMonthlyPeriod(query) ?? madridPeriod(now);
}

export function hasCanonicalScope(query: MonthlyQuery, scope: MonthlyScope) {
  const { year, month } = monthlyPeriodParams(scope);
  return (
    query.year === year &&
    query.month === month &&
    query.clinic === (scope.clinicId ?? undefined)
  );
}

export function resolveMonthlyScope(
  period: MonthlyPeriod,
  clinic: MonthlyQuery["clinic"],
  clinicOptions: readonly { id: string }[],
): MonthlyScope {
  const clinicId =
    typeof clinic === "string" &&
    clinic !== "" &&
    clinicOptions.some(({ id }) => id === clinic)
      ? clinic
      : null;
  return { ...period, clinicId };
}

export function monthlyScopeParams(scope: MonthlyScope) {
  const params = new URLSearchParams(monthlyPeriodParams(scope));
  if (scope.clinicId !== null) params.set("clinic", scope.clinicId);
  return params.toString();
}

export function monthlyClinicOptions<T extends { id: string; active: boolean }>(
  clinics: readonly T[],
  clinicIdsWithRows: ReadonlySet<string>,
  requestedClinic: MonthlyQuery["clinic"],
) {
  // Keep an explicitly selected, owned inactive clinic when its last row leaves.
  return clinics.filter(
    ({ id, active }) =>
      active || clinicIdsWithRows.has(id) || id === requestedClinic,
  );
}
