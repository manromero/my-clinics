"use server";

import { destinations } from "@/lib/navigation";
import { percentageForWrite } from "@/lib/money";
import { revalidatePath } from "next/cache";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { clinicWriteError, validateClinicFields } from "./clinic-write";

export async function createClinic(formData: FormData) {
  const { client, user } = await requireSupabaseActionSession();
  const fields = validateClinicFields(formData);
  if (fields.status === "invalid") return fields;

  try {
    const clinic = {
      name: fields.name,
      percentage: percentageForWrite(fields.percentageBasisPoints),
      owner_id: user.id,
    };
    const { error } = await client.from("clinics").insert(clinic);

    if (error) return clinicWriteError(error);
  } catch {
    return { status: "failed" } as const;
  }

  revalidatePath(destinations.clinics.href);
  revalidatePath(destinations.summary.href);
  revalidatePath(destinations.activity.href);
  return { status: "saved" } as const;
}
