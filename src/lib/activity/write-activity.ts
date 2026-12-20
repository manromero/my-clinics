import "server-only";

import { isActivityId, type ActivityId } from "@/lib/identifiers";
import {
  type DataResult,
  malformed,
  requestFailure,
  unexpectedFailure,
} from "@/lib/supabase/data-result";
import { centsDecimal } from "@/lib/money";
import type { Database } from "@/lib/supabase/database.types";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { parseActivityDraft } from "./activity-entry";

export type ActivityWriteResult =
  | DataResult<ActivityId>
  | { ok: false; reason: "malformed"; detail: "invalid" }
  | {
      ok: false;
      reason: "denied";
      detail:
        | "clinic-unavailable"
        | "activity-unavailable"
        | "edit-unavailable"
        | "session-changed";
    };

const invalid = { ok: false, reason: "malformed", detail: "invalid" } as const;
const changedOwner = {
  ok: false,
  reason: "denied",
  detail: "session-changed",
} as const;

type SaveTarget = { month: string } | { id: string };

export async function saveActivity(
  target: SaveTarget,
  expectedOwnerId: string,
  draft: unknown,
): Promise<ActivityWriteResult> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== expectedOwnerId) return changedOwner;
  if ("id" in target && !isActivityId(target.id)) return invalid;
  const entry = parseActivityDraft(
    draft,
    "month" in target ? target.month : undefined,
  );
  if (!entry) return invalid;
  const { date, clinicId, description, price, direct, calculationMode } = entry;
  try {
    // The generated RPC Args omit SQL parameter nullability. The RPC accepts
    // null for the optional description and percentage mode's direct amount.
    const args = {
      p_clinic_id: clinicId,
      p_activity_date: date,
      p_description: description,
      p_price: centsDecimal(price),
      p_calculation_mode: calculationMode,
      p_direct_amount: direct === null ? null : centsDecimal(direct),
    } as Database["public"]["Functions"]["create_activity"]["Args"];
    const { data, error, status } =
      "id" in target
        ? await client.rpc("update_activity", { ...args, p_id: target.id })
        : await client.rpc("create_activity", args);
    if (
      error?.code === "42501" &&
      (error.message === "Clinic is unavailable" ||
        error.message === "Activity is unavailable")
    )
      return {
        ok: false,
        reason: "denied",
        detail: "id" in target ? "edit-unavailable" : "clinic-unavailable",
      };
    if (error) return requestFailure(status, error.code);
    if (!isActivityId(data) || ("id" in target && data !== target.id))
      return malformed;
    return { ok: true, data };
  } catch {
    return unexpectedFailure("saveActivity");
  }
}

export async function deleteActivity(
  id: string,
  expectedOwnerId: string,
): Promise<ActivityWriteResult> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== expectedOwnerId) return changedOwner;
  if (!isActivityId(id)) return invalid;
  try {
    const { data, error, status } = await client.rpc("delete_activity", {
      p_id: id,
    });
    if (error?.code === "42501" && error.message === "Activity is unavailable")
      return { ok: false, reason: "denied", detail: "activity-unavailable" };
    if (error) return requestFailure(status, error.code);
    return data === id ? { ok: true, data: id } : malformed;
  } catch {
    return unexpectedFailure("deleteActivity");
  }
}
