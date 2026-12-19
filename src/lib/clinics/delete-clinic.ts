import "server-only";

import { type ClinicId, isClinicId, isTemplateId } from "@/lib/identifiers";
import {
  type DataResult,
  malformed,
  requestFailure,
  unexpectedFailure,
} from "@/lib/supabase/data-result";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { createTemplateServer } from "@/lib/templates/server";

type Deletion =
  | DataResult<ClinicId>
  | { ok: false; reason: "denied"; detail: "session-changed" | "missing" }
  | { ok: false; reason: "conflict"; detail: "linked-activity" };

export async function deleteOwnedClinic(
  id: string,
  expectedOwnerId: string,
  templateId?: string,
): Promise<Deletion> {
  const { client, user } = await requireSupabaseActionSession();
  if (user.id !== expectedOwnerId)
    return { ok: false, reason: "denied", detail: "session-changed" };
  if (!isClinicId(id)) return malformed;

  try {
    const { data, error, status } = await client.rpc("delete_clinic", {
      p_id: id,
    });
    // Only the specific exceptions raised by delete_clinic identify these
    // business outcomes. Other permission and FK errors remain generic.
    if (error?.code === "42501" && error.message === "Clinic is unavailable")
      return { ok: false, reason: "denied", detail: "missing" };
    if (
      error?.code === "23503" &&
      error.message === "Clinic has saved activity"
    )
      return { ok: false, reason: "conflict", detail: "linked-activity" };
    if (error) return requestFailure(status, error.code);
    if (data !== id) return malformed;
  } catch {
    return unexpectedFailure("deleteClinic");
  }

  // The form-observed UUID is only a cleanup candidate. The existing server
  // guard rejects foreign, current and publishable files. A concurrent unseen
  // replacement can remain private under the established retention policy.
  if (isTemplateId(templateId)) {
    try {
      await createTemplateServer(client)?.cleanupAffected(templateId);
    } catch {
      // Deletion already committed; a cleanup outage must not report failure.
      unexpectedFailure("cleanupAffected");
    }
  }
  return { ok: true, data: id };
}
