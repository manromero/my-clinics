import type { MonthlyClinic } from "@/lib/clinics/clinic";
import type { MonthlyScope } from "@/lib/monthly-scope/monthly-scope";
import { isClinicId } from "@/lib/identifiers";
import {
  isCalendarDate,
  madridDate,
  monthKey,
  type MonthlyPeriod,
} from "@/lib/calendar";
import { centsDecimal, parseMoney, roundedRate } from "@/lib/money";
import type { ActivityRow } from "./activity";

const newRowIrpfBasisPoints = 1500;

export type ActivityDraft = Pick<
  ActivityRow,
  "date" | "clinicId" | "description" | "calculationMode"
> & { priceCents: string; directCents: string | null };

export function newActivityDate(
  period: MonthlyPeriod,
  lastEntered?: ActivityRow["date"],
  now = new Date(),
) {
  const month = monthKey(period);
  if (lastEntered?.startsWith(`${month}-`)) return lastEntered;

  const today = madridDate(now);
  return today.startsWith(month + "-") ? today : "";
}

// PostgreSQL allows 131053 whole digits and two fractional digits per row.
const maxCentsDigits = 131055;

export function parseActivityAmount(raw: string) {
  const cents = parseMoney(raw);
  return cents !== null &&
    cents.toString().replace(/^-/, "").length <= maxCentsDigits
    ? cents
    : null;
}

export function deserializeActivityCents(value: unknown) {
  if (
    typeof value !== "string" ||
    value.replace(/^-/, "").length > maxCentsDigits ||
    !/^-?(0|[1-9]\d*)$/.test(value)
  )
    return null;
  return BigInt(value);
}

function activityAmountInput(cents: bigint) {
  return centsDecimal(cents).replace(".", ",");
}

export function activityEarnings(
  price: bigint,
  direct: bigint | null,
  percentageBasisPoints: number,
  irpfBasisPoints: number,
) {
  const grossCents = direct ?? roundedRate(price, percentageBasisPoints);
  return {
    grossCents,
    netCents: roundedRate(grossCents, 10000 - irpfBasisPoints),
  };
}

export type ActivityFields = {
  date: string;
  clinicId: string;
  description: string;
  mode: ActivityRow["calculationMode"];
  price: string;
  direct: string;
};

export type ActivityEntryContext = {
  scope: MonthlyScope;
  clinics: readonly MonthlyClinic[];
  row?: ActivityRow;
  lastCreatedClinicId?: string;
  lastEntered?: ActivityRow["date"];
};

export function initialActivityFields({
  scope,
  clinics,
  row,
  lastCreatedClinicId,
  lastEntered,
}: ActivityEntryContext): ActivityFields {
  function activeClinic(clinicId: string | null | undefined) {
    return clinics.find(({ id, active }) => active && id === clinicId)?.id;
  }
  return {
    date: row?.date ?? newActivityDate(scope, lastEntered),
    clinicId:
      row?.clinicId ??
      activeClinic(lastCreatedClinicId) ??
      activeClinic(scope.clinicId) ??
      "",
    description: row?.description ?? "",
    mode: row?.calculationMode ?? "percentage",
    price: row ? activityAmountInput(row.priceCents) : "",
    direct:
      row?.calculationMode === "direct"
        ? activityAmountInput(row.grossCents)
        : "",
  };
}

export function evaluateActivity(
  fields: ActivityFields,
  { scope, clinics, row }: ActivityEntryContext,
) {
  const availableClinics = clinics.filter(
    ({ active, id }) => active || id === row?.clinicId,
  );
  const clinic = availableClinics.find(({ id }) => id === fields.clinicId);
  const percentage =
    row && row.clinicId === fields.clinicId
      ? row.appliedPercentageBasisPoints
      : clinic?.percentageBasisPoints;
  const irpf = row?.appliedIrpfBasisPoints ?? newRowIrpfBasisPoints;
  const price = parseActivityAmount(fields.price);
  const direct =
    fields.mode === "direct" ? parseActivityAmount(fields.direct) : null;
  const invalidDirect = fields.mode === "direct" && direct === null;
  const date = isCalendarDate(fields.date) ? fields.date : null;
  const outsideMonth = !row && !fields.date.startsWith(monthKey(scope) + "-");
  const errors = {
    date: !date ? "invalid" : outsideMonth ? "outside-month" : undefined,
    clinic: !clinic,
    price: price === null,
    direct: invalidDirect,
  };
  const earnings =
    price !== null && percentage !== undefined && !invalidDirect
      ? activityEarnings(price, direct, percentage, irpf)
      : null;
  const draft: ActivityDraft | null =
    date && !outsideMonth && clinic && price !== null && !invalidDirect
      ? {
          date,
          clinicId: clinic.id,
          description: fields.description.trim() || null,
          calculationMode: fields.mode,
          priceCents: price.toString(),
          directCents: direct?.toString() ?? null,
        }
      : null;
  return { availableClinics, errors, percentage, irpf, earnings, draft };
}

// Server Actions receive untrusted serialized cents, never computed amounts or rates.
export function parseActivityDraft(input: unknown, creationMonth?: string) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const {
    date,
    clinicId,
    description,
    calculationMode,
    priceCents,
    directCents,
  } = input as Record<string, unknown>;
  const price = deserializeActivityCents(priceCents);
  const direct = deserializeActivityCents(directCents);
  if (
    !isCalendarDate(date) ||
    (creationMonth !== undefined && !date.startsWith(creationMonth + "-")) ||
    !isClinicId(clinicId) ||
    (description !== null && typeof description !== "string") ||
    price === null ||
    (calculationMode !== "percentage" && calculationMode !== "direct") ||
    (calculationMode === "percentage" && directCents !== null) ||
    (calculationMode === "direct" && direct === null)
  )
    return null;
  return {
    date,
    clinicId,
    description: description?.trim() || null,
    calculationMode,
    price,
    direct,
  };
}
