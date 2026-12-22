"use server";

import {
  reserveClinicSave,
  commitClinicSave,
  abandonClinicSave,
  type SaveFailure,
} from "@/lib/clinics/save-clinic";
import type { TemplateSaveInput } from "@/lib/templates/infrastructure";
import { templateRejection } from "@/lib/templates/rejection";
import { fieldFeedback } from "./clinic-write";
import { invalidateClinicViews } from "./invalidate-clinic-views";

function failure({ detail, rejection }: SaveFailure) {
  return {
    status: "failed" as const,
    message: rejection
      ? templateRejection(rejection)
      : detail === "stale"
        ? "Otra sesión ha cambiado esta clínica. Cierra y vuelve a abrir el formulario para revisar los datos actuales."
        : "No se pudo completar la operación. Conservamos tus datos para reintentar.",
    reset: !!rejection || detail === "stale" || detail === "expired",
  };
}

export async function beginClinicSave(
  input: TemplateSaveInput,
  ownerId: string,
) {
  const result = await reserveClinicSave(input, ownerId);
  if (result.ok)
    return { status: "ready" as const, reservation: result.reservation };
  if ("fields" in result && result.fields) return fieldFeedback(result.fields);
  return failure(result);
}

export async function finishClinicSave(requestId: string, ownerId: string) {
  const result = await commitClinicSave(requestId, ownerId);
  if (!result.ok) {
    if ("detail" in result && result.detail === "duplicate")
      return {
        status: "invalid" as const,
        nameError: "Ya existe una clínica con ese nombre.",
        reset: true,
      };
    return failure(result);
  }
  invalidateClinicViews();
  return result.data;
}

export async function cancelClinicSave(requestId: string, ownerId: string) {
  const result = await abandonClinicSave(requestId, ownerId);
  if (!result.ok) return failure(result);
  if (result.data.status === "saved") invalidateClinicViews();
  return result.data;
}
