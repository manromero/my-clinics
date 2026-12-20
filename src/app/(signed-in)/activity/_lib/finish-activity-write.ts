import "server-only";
import { revalidatePath } from "next/cache";
import { destinations } from "@/lib/navigation";
import type { ActivityWriteResult } from "@/lib/activity/write-activity";

export function finishActivityWrite(result: ActivityWriteResult) {
  if (!result.ok) return "detail" in result ? result.detail : "failed";
  revalidatePath(destinations.activity.href);
  revalidatePath(destinations.summary.href);
  return "saved";
}
