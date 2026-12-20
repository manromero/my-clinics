import "server-only";
import { malformed, requestFailure } from "@/lib/supabase/data-result";

import type { requireSupabaseSession } from "@/lib/supabase/session";
import { monthBounds, type MonthlyPeriod } from "@/lib/calendar";

type Client = Awaited<ReturnType<typeof requireSupabaseSession>>["client"];
export function monthlyDateRange(period: MonthlyPeriod) {
  const { start, end } = monthBounds(period);
  return { p_start: start, p_end: end };
}

export async function readMonthlyTotals(
  client: Client,
  range: ReturnType<typeof monthlyDateRange>,
  clinicId: string | null = null,
) {
  const { data, error, status } = await client
    .rpc("activity_period_totals", {
      ...range,
      ...(clinicId === null ? {} : { p_clinic_id: clinicId }),
    })
    .single();
  if (error) return requestFailure(status, error.code);
  if (!data) return malformed;
  return { ok: true, data } as const;
}
