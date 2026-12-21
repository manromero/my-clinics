import "server-only";
import { monthBounds, type MonthlyPeriod } from "@/lib/calendar";
import { readMonthlyClinics } from "@/lib/clinics/list-clinics";
import { hundredths } from "@/lib/decimal";
import { isClinicId, type ClinicId } from "@/lib/identifiers";
import type { MonthlyTotals } from "@/lib/monthly-measures/monthly-measures";
import {
  type DataResult,
  malformed,
  requestFailure,
  unexpectedFailure,
} from "@/lib/supabase/data-result";
import type { requireSupabaseSession } from "@/lib/supabase/session";
import { scopedActivity, type MonthlyActivity } from "./monthly-activity";
import type { MonthlyQuery } from "./monthly-scope";

type Client = Awaited<ReturnType<typeof requireSupabaseSession>>["client"];

export function monthlyDateRange(period: MonthlyPeriod) {
  const { start, end } = monthBounds(period);
  return { p_start: start, p_end: end };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function parseTotals(row: Record<string, unknown>): MonthlyTotals | null {
  const count = row.row_count;
  if (typeof count !== "string" || !/^(0|[1-9]\d*)$/.test(count)) return null;
  const rowCount = Number(count);
  if (!Number.isSafeInteger(rowCount)) return null;
  try {
    return {
      priceCents: hundredths(row.price),
      grossCents: hundredths(row.gross),
      netCents: hundredths(row.net),
      rowCount,
    };
  } catch {
    return null;
  }
}

function parseGroups(data: unknown) {
  if (!isRecord(data) || !Array.isArray(data.clinics)) return null;
  const overall = parseTotals(data);
  if (!overall) return null;
  const byClinic = new Map<ClinicId, MonthlyTotals>();
  for (const group of data.clinics) {
    if (
      !isRecord(group) ||
      !isClinicId(group.clinic_id) ||
      byClinic.has(group.clinic_id)
    )
      return null;
    const totals = parseTotals(group);
    if (!totals || totals.rowCount === 0) return null;
    byClinic.set(group.clinic_id, totals);
  }
  return { overall, byClinic };
}

// Both routes pass their verified session client. The RPC includes every
// clinic group in one row, independent of the Activity list's page size.
export async function readMonthlyActivity(
  client: Client,
  period: MonthlyPeriod,
  requestedClinic: MonthlyQuery["clinic"],
): Promise<DataResult<MonthlyActivity>> {
  try {
    const [clinics, { data, error, status }] = await Promise.all([
      readMonthlyClinics(client),
      client.rpc("activity_period_totals", monthlyDateRange(period)).single(),
    ]);
    if (!clinics.ok) return clinics;
    if (error) return requestFailure(status, error.code);
    const groups = parseGroups(data);
    if (!groups) return malformed;
    const month = scopedActivity(period, requestedClinic, clinics.data, groups);
    return month ? { ok: true, data: month } : malformed;
  } catch {
    return unexpectedFailure("readMonthlyActivity");
  }
}
