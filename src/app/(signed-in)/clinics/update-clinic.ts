"use server";

import { destinations } from "@/lib/navigation";
import { percentageForWrite } from "@/lib/money";
import { revalidatePath } from "next/cache";
import { isClinicId } from "@/lib/identifiers";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import {
  clinicWriteError,
  validateClinicFields,
  type ClinicSaveResult,
} from "./clinic-write";

export async function updateClinic(
  id: string,
  formData: FormData,
): Promise<ClinicSaveResult> {
  const { client } = await requireSupabaseActionSession();
  const fields = validateClinicFields(formData);
  if (fields.status === "invalid") return fields;

  if (!isClinicId(id)) return { status: "missing" };
  const state = formData.get("active");
  if (state !== "active" && state !== "inactive") return { status: "failed" };

  try {
    const { data, error } = await client
      .from("clinics")
      .update({
        name: fields.name,
        percentage: percentageForWrite(fields.percentageBasisPoints),
        active: state === "active",
      })
      // Keep bigint IDs as strings on both sides of the PostgREST request.
      .filter("id", "eq", id)
      .select("id::text")
      .overrideTypes<{ id: string }[], { merge: false }>();

    if (error) return clinicWriteError(error);
    if (data?.length === 0) return { status: "missing" };
    if (data?.length !== 1 || data[0].id !== id) return { status: "failed" };
  } catch {
    return { status: "failed" };
  }

  revalidatePath(destinations.clinics.href);
  revalidatePath(destinations.summary.href);
  revalidatePath(destinations.activity.href);
  return { status: "saved" };
}
