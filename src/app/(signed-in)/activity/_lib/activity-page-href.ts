import type { MonthlyScope } from "@/lib/monthly-scope/monthly-scope";
import { destinations, monthlyHref } from "@/lib/navigation";

export function activityPageHref(scope: MonthlyScope, page: number) {
  const href = monthlyHref(destinations.activity.href, scope);
  return page > 1 ? `${href}&page=${page}` : href;
}
