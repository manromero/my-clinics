import { percentageBasisPoints } from "@/lib/money";
import type { ClinicId, Revision, TemplateId } from "@/lib/identifiers";
import { parseDecimal } from "@/lib/decimal";

export type MonthlyClinic = {
  id: ClinicId;
  name: string;
  percentageBasisPoints: number;
  active: boolean;
};

export type Clinic = MonthlyClinic & {
  revision: Revision;
  template?: { id: TemplateId; name: string };
};

export const CLINIC_NAME_MAX_LENGTH = 200;

export function countClinicNameCharacters(name: string) {
  return [...name].length;
}

export function parseClinicPercentage(raw: string) {
  return parseDecimal(raw.trim(), { min: "0", max: "100" });
}

export function validateClinicFields(rawName: string, rawPercentage: string) {
  const name = rawName.trim();
  const nameError =
    countClinicNameCharacters(rawName) > CLINIC_NAME_MAX_LENGTH
      ? "length"
      : !name
        ? "required"
        : undefined;
  const percentage = parseClinicPercentage(rawPercentage);
  if (nameError || percentage.status !== "valid")
    return { status: "invalid", nameError, percentage } as const;
  return {
    status: "valid",
    name,
    percentageBasisPoints: percentageBasisPoints(percentage.decimal),
  } as const;
}
