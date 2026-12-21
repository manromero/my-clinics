type Identifier<Kind extends string> = string & { readonly kind: Kind };

export type ClinicId = Identifier<"clinic">;
export type ActivityId = Identifier<"activity">;
export type Revision = Identifier<"revision">;
export type TemplateId = Identifier<"template">;

function positiveBigint(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[1-9][0-9]{0,18}$/.test(value) &&
    BigInt(value) <= BigInt("9223372036854775807")
  );
}

export function isClinicId(value: unknown): value is ClinicId {
  return positiveBigint(value);
}

export function isActivityId(value: unknown): value is ActivityId {
  return positiveBigint(value);
}

export function isRevision(value: unknown): value is Revision {
  return positiveBigint(value);
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
  );
}

export function isTemplateId(value: unknown): value is TemplateId {
  return isUuid(value);
}
