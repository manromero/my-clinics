import "server-only";
import { destinations } from "@/lib/navigation";
import { revalidatePath } from "next/cache";

export function invalidateClinicViews() {
  revalidatePath(destinations.clinics.href);
  revalidatePath(destinations.summary.href);
  revalidatePath(destinations.activity.href);
  revalidatePath(destinations.invoices.href);
}
