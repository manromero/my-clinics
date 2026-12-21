const group = "app/(signed-in)/";
const decimal = "lib/components/decimal-input/parse-decimal.ts";

// Keep these paths protected when their last callers disappear.
export const retired = new Set([
  group + "clinics/create-clinic.ts",
  group + "clinics/update-clinic.ts",
  group + "activity/_lib/activity-entry.ts",
  group + "activity/_lib/activity-view.ts",
  group + "activity/_lib/read-activity.ts",
  group + "activity/_lib/write-activity.ts",
  group + "summary/_lib/read-summary.ts",
  group + "summary/_lib/summary-view.ts",
  group + "invoices/invoice-contracts.ts",
  group + "invoices/fill-invoice-pdf.ts",
  decimal,
  group + "clinics/sign-out.ts",
  group + "clinics/list-clinics.ts",
  group + "clinics/clinic-load-error.tsx",
  group + "activity/_components/activity-load-error.tsx",
  group + "summary/_components/summary-load-error.tsx",
]);

export const exceptions = [];
