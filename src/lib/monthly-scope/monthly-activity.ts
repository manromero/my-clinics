import type { MonthlyClinic } from "@/lib/clinics/clinic";
import type { ClinicId } from "@/lib/identifiers";
import type { MonthlyTotals } from "@/lib/monthly-measures/monthly-measures";
import {
  monthlyClinicOptions,
  resolveMonthlyScope,
  type MonthlyPeriod,
  type MonthlyQuery,
  type MonthlyScope,
} from "./monthly-scope";

export type MonthlyActivity = {
  scope: MonthlyScope;
  clinicOptions: readonly MonthlyClinic[];
  clinics: readonly { clinic: MonthlyClinic; totals: MonthlyTotals }[];
  totals: MonthlyTotals;
};

const zeroTotals: MonthlyTotals = {
  priceCents: BigInt(0),
  grossCents: BigInt(0),
  netCents: BigInt(0),
  rowCount: 0,
};

export function scopedActivity(
  period: MonthlyPeriod,
  requestedClinic: MonthlyQuery["clinic"],
  accountClinics: readonly MonthlyClinic[],
  {
    overall,
    byClinic,
  }: { overall: MonthlyTotals; byClinic: ReadonlyMap<ClinicId, MonthlyTotals> },
): MonthlyActivity | null {
  // Reconcile all groups before filtering. A missing or unowned group must
  // never turn a failed read into an empty selection or partial total.
  const groups = accountClinics.flatMap((clinic) => {
    const totals = byClinic.get(clinic.id);
    return totals ? [{ clinic, totals }] : [];
  });
  if (groups.length !== byClinic.size) return null;
  const sum = groups.reduce(
    (sum, { totals }) => ({
      priceCents: sum.priceCents + totals.priceCents,
      grossCents: sum.grossCents + totals.grossCents,
      netCents: sum.netCents + totals.netCents,
      rowCount: sum.rowCount + totals.rowCount,
    }),
    zeroTotals,
  );
  if (
    sum.rowCount !== overall.rowCount ||
    sum.priceCents !== overall.priceCents ||
    sum.grossCents !== overall.grossCents ||
    sum.netCents !== overall.netCents
  )
    return null;

  const clinicOptions = monthlyClinicOptions(
    accountClinics,
    new Set(byClinic.keys()),
    requestedClinic,
  );
  const scope = resolveMonthlyScope(period, requestedClinic, clinicOptions);
  if (scope.clinicId === null)
    return { scope, clinicOptions, clinics: groups, totals: overall };
  const clinics = groups.filter(({ clinic }) => clinic.id === scope.clinicId);
  return {
    scope,
    clinicOptions,
    clinics,
    totals: clinics[0]?.totals ?? zeroTotals,
  };
}
