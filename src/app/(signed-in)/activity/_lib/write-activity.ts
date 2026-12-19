import "server-only";

import { isActivityId, isClinicId } from "@/lib/identifiers";
import { isCalendarDate } from "@/lib/calendar";
import { centsDecimal } from "@/lib/money";
import type { Database } from "@/lib/supabase/database.types";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { deserializeActivityCents } from "./activity-entry";

export type ActivityWriteResult =
  | "saved"
  | "invalid"
  | "clinic-unavailable"
  | "activity-unavailable"
  | "edit-unavailable"
  | "session-changed"
  | "failed";

type SaveTarget = { month: string } | { id: string };

export async function saveActivity(
  target: SaveTarget,
  expectedOwnerId: string,
  draft: unknown,
): Promise<ActivityWriteResult> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== expectedOwnerId) return "session-changed";
  if (!draft || typeof draft !== "object") return "invalid";

  const {
    date,
    clinicId,
    description,
    calculationMode,
    priceCents,
    directCents,
  } = draft as Record<string, unknown>;
  const price = deserializeActivityCents(priceCents);
  const direct = deserializeActivityCents(directCents);
  if (
    !isCalendarDate(date) ||
    ("month" in target && !date.startsWith(`${target.month}-`)) ||
    ("id" in target && !isActivityId(target.id)) ||
    !isClinicId(clinicId) ||
    (description !== null && typeof description !== "string") ||
    price === null ||
    (calculationMode !== "percentage" && calculationMode !== "direct") ||
    (calculationMode === "percentage" && directCents !== null) ||
    (calculationMode === "direct" && direct === null)
  ) {
    return "invalid";
  }

  try {
    // The generated RPC Args omit SQL parameter nullability. The RPC accepts
    // null for the optional description and percentage mode's direct amount.
    const args = {
      p_clinic_id: clinicId,
      p_activity_date: date,
      p_description: description?.trim() || null,
      p_price: centsDecimal(price),
      p_calculation_mode: calculationMode,
      p_direct_amount: direct === null ? null : centsDecimal(direct),
    } as Database["public"]["Functions"]["create_activity"]["Args"];
    if ("id" in target) {
      const { data, error } = await client.rpc("update_activity", {
        ...args,
        p_id: target.id,
      });
      if (error?.code === "42501") return "edit-unavailable";
      return !error && data === target.id ? "saved" : "failed";
    }

    const { data, error } = await client.rpc("create_activity", args);
    if (error?.code === "42501") return "clinic-unavailable";
    return !error && isActivityId(data) ? "saved" : "failed";
  } catch {
    return "failed";
  }
}

export async function deleteActivity(
  id: string,
  expectedOwnerId: string,
): Promise<ActivityWriteResult> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== expectedOwnerId) return "session-changed";
  if (!isActivityId(id)) return "invalid";

  try {
    const { data, error } = await client.rpc("delete_activity", { p_id: id });
    if (error?.code === "42501") return "activity-unavailable";
    return !error && data === id ? "saved" : "failed";
  } catch {
    return "failed";
  }
}
