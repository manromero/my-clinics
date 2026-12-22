import "server-only";

import {
  monthlyDateRange,
  readMonthlyActivity,
} from "@/lib/monthly-scope/read-monthly-activity";
import { isActivityId, isClinicId } from "@/lib/identifiers";
import { isCalendarDate } from "@/lib/calendar";
import { hundredths } from "@/lib/decimal";
import { percentageBasisPoints } from "@/lib/money";
import {
  type DataResult,
  malformed,
  unexpectedFailure,
  requestFailure,
} from "@/lib/supabase/data-result";
import { requireSupabaseSession } from "@/lib/supabase/session";
import type { MonthlyPeriod } from "@/lib/monthly-scope/monthly-scope";
import { type ActivityRow, type ActivityViewData } from "./activity";

type Client = Awaited<ReturnType<typeof requireSupabaseSession>>["client"];
const activityPageSize = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function mapActivity(record: unknown): ActivityRow | null {
  if (!isRecord(record)) return null;
  const {
    activity_key: id,
    clinic_key: clinicId,
    activity_date: date,
    calculation_mode: calculationMode,
    description,
  } = record;
  if (
    !isActivityId(id) ||
    !isClinicId(clinicId) ||
    !isCalendarDate(date) ||
    (calculationMode !== "percentage" && calculationMode !== "direct") ||
    (description !== null && typeof description !== "string")
  ) {
    return null;
  }
  try {
    return {
      id,
      clinicId,
      date,
      description,
      calculationMode,
      priceCents: hundredths(record.price),
      grossCents: hundredths(record.gross),
      netCents: hundredths(record.net),
      appliedPercentageBasisPoints: percentageBasisPoints(
        record.applied_percentage,
      ),
      appliedIrpfBasisPoints: percentageBasisPoints(record.applied_irpf),
    };
  } catch {
    return null;
  }
}

async function readRows(
  client: Client,
  range: ReturnType<typeof monthlyDateRange>,
  clinicId: string | null,
  first: number,
  size: number,
): Promise<DataResult<ActivityRow[]>> {
  const rows: ActivityRow[] = [];
  // A Data API response limit may be lower than the visible page size.
  while (rows.length < size) {
    const query = client
      .from("activity")
      .select(
        "activity_key:id::text,clinic_key:clinic_id::text,activity_date,description,calculation_mode,price::text,gross::text,net::text,applied_percentage::text,applied_irpf::text",
      )
      .gte("activity_date", range.p_start)
      .lt("activity_date", range.p_end)
      .order("activity_date", { ascending: false })
      .order("id")
      .range(first + rows.length, first + size - 1);
    // Filter with the text ID so bigint values never pass through JS numbers.
    if (clinicId !== null) query.filter("clinic_id", "eq", clinicId);
    const { data, error, status } = await query;
    if (error) return requestFailure(status, error.code);
    if (
      !Array.isArray(data) ||
      !data.length ||
      data.length > size - rows.length
    )
      return malformed;
    for (const record of data) {
      const row = mapActivity(record);
      if (
        !row ||
        (clinicId !== null && row.clinicId !== clinicId) ||
        !row.date.startsWith(range.p_start.slice(0, 7) + "-")
      )
        return malformed;
      const previous = rows.at(-1);
      if (
        previous &&
        (row.date > previous.date ||
          (row.date === previous.date && BigInt(row.id) <= BigInt(previous.id)))
      ) {
        return malformed;
      }
      rows.push(row);
    }
  }
  return { ok: true, data: rows };
}

async function readLastEnteredDate(
  client: Client,
  range: ReturnType<typeof monthlyDateRange>,
) {
  const { data, error, status } = await client
    .from("activity")
    .select("activity_date")
    .gte("activity_date", range.p_start)
    .lt("activity_date", range.p_end)
    .order("id", { ascending: false })
    .limit(1);
  if (error) return requestFailure(status, error.code);
  if (!Array.isArray(data) || data.length > 1) return malformed;
  if (!data.length) return { ok: true, data: undefined } as const;
  const date = data[0]?.activity_date;
  if (
    !isCalendarDate(date) ||
    !date.startsWith(range.p_start.slice(0, 7) + "-")
  )
    return malformed;
  return { ok: true, data: date } as const;
}

type ActivityPage = ActivityViewData & {
  page: number;
  pageCount: number;
  lastEntered?: ActivityRow["date"];
};

export async function readActivity(
  period: MonthlyPeriod,
  requested: { clinic?: string; page: number },
): Promise<DataResult<ActivityPage>> {
  const { client } = await requireSupabaseSession();
  try {
    const range = monthlyDateRange(period);
    const [month, lastEntered] = await Promise.all([
      readMonthlyActivity(client, period, requested.clinic),
      readLastEnteredDate(client, range),
    ]);
    if (!month.ok) return month;
    if (!lastEntered.ok) return lastEntered;
    const { scope, clinicOptions, totals } = month.data;
    const pageCount = Math.max(
      1,
      Math.ceil(totals.rowCount / activityPageSize),
    );
    const page = Math.min(requested.page, pageCount);
    const first = (page - 1) * activityPageSize;
    const rows = await readRows(
      client,
      range,
      scope.clinicId,
      first,
      Math.min(activityPageSize, totals.rowCount - first),
    );
    if (!rows.ok) return rows;
    return {
      ok: true,
      data: {
        scope,
        clinicOptions,
        rows: rows.data,
        totals,
        canCreate: clinicOptions.some(({ active }) => active),
        page,
        pageCount,
        lastEntered: lastEntered.data,
      },
    };
  } catch {
    return unexpectedFailure("readActivity");
  }
}
