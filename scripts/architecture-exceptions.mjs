const group = "app/(signed-in)/";
const decimal = "lib/components/decimal-input/parse-decimal.ts";
const activityView = group + "activity/_lib/activity-view.ts";
const templateField = group + "clinics/clinic-template-field.tsx";
const createClinic = group + "clinics/create-clinic.ts";
const updateClinic = group + "clinics/update-clinic.ts";

// Keep these paths protected when their last callers disappear.
export const retired = new Set([
  createClinic,
  updateClinic,
  decimal,
  group + "clinics/list-clinics.ts",
  group + "clinics/clinic-load-error.tsx",
  group + "activity/_components/activity-load-error.tsx",
  group + "summary/_components/summary-load-error.tsx",
]);

export const exceptions = [
  {
    rule: "private-route",
    from: "app/login/page.tsx",
    to: activityView,
    reason: "The signed-in redirect uses the Activity URL builder.",
    task: "10",
  },
  {
    rule: "private-route",
    from: "app/auth/callback/route.ts",
    to: activityView,
    reason: "The OAuth callback uses the Activity URL builder.",
    task: "10",
  },
  {
    rule: "private-route",
    from: group + "_components/signed-in-shell.tsx",
    to: group + "clinics/sign-out.ts",
    reason: "The shell calls the sign-out action owned by Clinics.",
    task: "10",
  },
  {
    rule: "logic-to-ui",
    from: group + "clinics/clinic-write.ts",
    to: templateField,
    typeOnly: true,
    reason: "Save results borrow TemplateIntent from the field.",
    task: "11",
  },
  {
    rule: "logic-to-ui",
    from: group + "clinics/template-save.ts",
    to: templateField,
    typeOnly: true,
    reason: "Upload retries borrow TemplateIntent from the field.",
    task: "11",
  },
  {
    rule: "retired",
    from: group + "clinics/clinic-creation.tsx",
    to: createClinic,
    reason: "Creation still supplies the legacy create callback.",
    task: "11",
  },
  {
    rule: "retired",
    from: group + "clinics/clinic-list.tsx",
    to: updateClinic,
    reason: "Editing still supplies the legacy update callback.",
    task: "11",
  },
];
