import type { ClinicId, Revision, TemplateId } from "@/lib/identifiers";
import {
  CLINIC_NAME_MAX_LENGTH,
  validateClinicFields,
  type parseClinicPercentage,
  type Clinic,
} from "@/lib/clinics/clinic";

export type TemplateIntent =
  { kind: "keep" } | { kind: "remove" } | { kind: "replace"; file: File };

export type ClinicSavedTarget = {
  id: ClinicId;
  revision: Revision;
  templateId: TemplateId | null;
};

type InvalidClinicFields = {
  status: "invalid";
  nameError?: string;
  percentageError?: string;
};

export type ClinicSaveResult =
  | {
      status: "saved" | "failed" | "missing";
      message?: string;
      cleanupPending?: boolean;
      target?: ClinicSavedTarget;
    }
  | {
      status: "recovered";
      clinic: Clinic;
      cleanupPending: boolean;
      intent?: TemplateIntent;
      templateError?: string;
    }
  | InvalidClinicFields;

const nameLengthError = `El nombre de la clínica debe tener como máximo ${CLINIC_NAME_MAX_LENGTH} caracteres.`;

function percentageMessage(result: ReturnType<typeof parseClinicPercentage>) {
  switch (result.status) {
    case "valid":
      return undefined;
    case "empty":
      return "Introduce el porcentaje por defecto.";
    case "incomplete":
      return "Introduce un porcentaje válido.";
    case "invalid":
      switch (result.reason) {
        case "precision":
          return "Usa como máximo dos decimales.";
        case "min":
        case "max":
          return "Introduce un porcentaje entre 0 y 100.";
        default:
          return "Introduce un porcentaje válido.";
      }
  }
}

export function fieldFeedback(
  fields: Extract<
    ReturnType<typeof validateClinicFields>,
    { status: "invalid" }
  >,
): InvalidClinicFields {
  return {
    status: "invalid",
    nameError:
      fields.nameError === "length"
        ? nameLengthError
        : fields.nameError
          ? "Introduce el nombre de la clínica."
          : undefined,
    percentageError: percentageMessage(fields.percentage),
  };
}

export function readClinicFields(data: FormData) {
  const name = data.get("name");
  const percentage = data.get("percentage");
  const fields = validateClinicFields(
    typeof name === "string" ? name : "",
    typeof percentage === "string" ? percentage : "",
  );
  return fields.status === "valid" ? fields : fieldFeedback(fields);
}
