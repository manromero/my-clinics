import type { ClinicId, Revision, TemplateId } from "@/lib/identifiers";
import { parseDecimal } from "@/lib/decimal";

export type Clinic = {
  id: ClinicId;
  name: string;
  percentageBasisPoints: number;
  active: boolean;
  revision?: Revision;
  template?: { id: TemplateId; name: string };
};

export const CLINIC_NAME_MAX_LENGTH = 200;

export function countClinicNameCharacters(name: string) {
  return [...name].length;
}

export function parseClinicPercentage(raw: string) {
  return parseDecimal(raw.trim(), { min: "0", max: "100" });
}
