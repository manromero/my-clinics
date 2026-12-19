import { madridDate, monthKey, type MonthlyPeriod } from "@/lib/calendar";
import { centsDecimal, parseMoney, roundedRate } from "@/lib/money";
import type { ActivityRow } from "./activity-view";

export const defaultIrpfBasisPoints = 1500;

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

export function activityAmountInput(cents: bigint) {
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
