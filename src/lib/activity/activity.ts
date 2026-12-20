import type { ActivityId, ClinicId } from "@/lib/identifiers";
import type { CalendarDate } from "@/lib/calendar";
import type { MonthlyScope } from "@/lib/monthly-scope/monthly-scope";
import type { MonthlyClinic } from "@/lib/clinics/clinic";
import type { MonthlyTotals } from "@/lib/monthly-measures/monthly-measures";

export type ActivityRow = {
  priceCents: bigint;
  grossCents: bigint;
  netCents: bigint;
  id: ActivityId;
  date: CalendarDate;
  clinicId: ClinicId;
  description: string | null;
  calculationMode: "percentage" | "direct";
  appliedPercentageBasisPoints: number;
  appliedIrpfBasisPoints: number;
};

export type ActivityViewData = {
  scope: MonthlyScope;
  // Active clinics, inactive clinics with activity, and the selected owned clinic.
  clinicOptions: readonly MonthlyClinic[];
  rows: readonly ActivityRow[];
  totals: MonthlyTotals;
  // Creation is available when the account has an active clinic, regardless of the filter.
  canCreate: boolean;
};
