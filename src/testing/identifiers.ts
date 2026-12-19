import {
  isActivityId,
  isClinicId,
  isRevision,
  isTemplateId,
} from "@/lib/identifiers";

function fixtureId<T extends string>(valid: (input: unknown) => input is T) {
  return (value: string) => {
    if (!valid(value)) throw new Error("Invalid fixture identifier");
    return value;
  };
}

export const clinicId = fixtureId(isClinicId);
export const activityId = fixtureId(isActivityId);
export const revision = fixtureId(isRevision);
export const templateId = fixtureId(isTemplateId);
export const savedTemplateId = templateId(
  "11111111-1111-4111-8111-000000000001",
);
