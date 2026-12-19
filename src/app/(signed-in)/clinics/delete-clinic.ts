"use server";

import { revalidatePath } from "next/cache";
import { deleteOwnedClinic } from "@/lib/clinics/delete-clinic";

export type ClinicDeleteResult =
  "deleted" | "linked-activity" | "session-changed" | "missing" | "failed";

export async function deleteClinic(
  id: string,
  expectedOwnerId: string,
  templateId?: string,
): Promise<ClinicDeleteResult> {
  const result = await deleteOwnedClinic(id, expectedOwnerId, templateId);
  if (!result.ok) return "detail" in result ? result.detail : "failed";

  revalidatePath("/clinics");
  revalidatePath("/summary");
  revalidatePath("/activity");
  revalidatePath("/invoices");
  return "deleted";
}
