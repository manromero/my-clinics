import { percentageForWrite } from "@/lib/money";
import { isTemplateId } from "@/lib/identifiers";
import { createClient } from "@supabase/supabase-js";
import { publicSupabaseConfig } from "@/lib/supabase/public-config";
import type { Clinic } from "@/lib/clinics/clinic";
import type { TemplateIntent } from "./clinic-write";
import {
  afterCleanup,
  committedSave,
  matchesSubmission,
  readSubmission,
  type ClinicDraft,
  type ClinicSaveAttempt,
  type SaveResult,
  type Submission,
  type UncertainSave,
} from "./clinic-save-state";
import {
  beginClinicSave,
  cancelClinicSave,
  finishClinicSave,
} from "./template-actions";

type Attempts = {
  ownerId: string;
  current: ClinicSaveAttempt | null;
  isCurrent: () => boolean;
  set: (value: ClinicSaveAttempt | null) => void;
};

async function retrySavedCleanup(
  attempts: Attempts,
  attempt: Extract<ClinicSaveAttempt, { phase: "cleanup" }>,
): Promise<SaveResult> {
  const receipt = await finishClinicSave(attempt.id, attempts.ownerId).catch(
    () => null,
  );
  const next = afterCleanup(
    attempt,
    receipt?.status === "saved" && !receipt.cleanupPending,
  );
  attempts.set(next.attempt);
  return next.result;
}

async function cancelRequest(
  attempts: Attempts,
  attempt: UncertainSave,
  draft: ClinicDraft,
): Promise<SaveResult> {
  const response = await cancelClinicSave(attempt.id, attempts.ownerId);
  if (response.status === "saved") {
    const next = committedSave(attempt, response, draft);
    attempts.set(next.attempt);
    return next.result;
  }
  if (response.status === "failed" || response.cleanupPending) {
    return {
      status: "failed",
      message:
        "No se pudo completar la limpieza de este intento. Reintenta Cancelar; tus datos guardados se conservan.",
    };
  }
  attempts.set(null);
  return { status: "cancelled" };
}

export async function cancelTemplateAttempt(
  attempts: Attempts,
  draft: ClinicDraft,
): Promise<SaveResult> {
  const attempt = attempts.current;
  if (!attempt || attempt.phase === "draft") return { status: "cancelled" };
  if (attempt.phase === "cleanup") return retrySavedCleanup(attempts, attempt);
  return cancelRequest(attempts, attempt, draft);
}

async function begin(submitted: Submission, attempts: Attempts) {
  const { base, intent } = submitted;
  const file = intent.kind === "replace" ? intent.file : undefined;
  const sha256 = file
    ? Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("")
    : undefined;
  const id = crypto.randomUUID();
  if (!isTemplateId(id)) throw new Error("Invalid request UUID");
  // Don't start a remote operation if navigation retired the editor while
  // hashing the file. A retry must always have a retained request ID.
  if (!attempts.isCurrent()) return { status: "failed" } as const;
  attempts.set({ id, phase: "begin", submitted });
  const begun = await beginClinicSave(
    {
      requestId: id,
      clinicId: base?.id ?? null,
      revision: base?.revision ?? null,
      name: submitted.name,
      percentage: percentageForWrite(submitted.percentageBasisPoints),
      active: submitted.active,
      mode: intent.kind,
      filename: file?.name,
      bytes: file?.size,
      sha256,
    },
    attempts.ownerId,
  );
  if (begun.status !== "ready") return begun;
  if (!attempts.isCurrent()) return { status: "failed" } as const;
  if (file) {
    const { uploadGrant, uploadPath } = begun.reservation;
    const config = publicSupabaseConfig();
    if (!config || !uploadGrant || !uploadPath)
      return { status: "failed" } as const;
    const storage = createClient(config.projectUrl, config.publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }).storage;
    const uploaded = await storage
      .from("clinic-templates")
      .uploadToSignedUrl(uploadPath, uploadGrant.token, file, {
        contentType: "application/pdf",
        upsert: false,
      });
    if (uploaded.error)
      return {
        status: "failed",
        message:
          "No se pudo subir el PDF. La clínica y su plantilla guardada se conservan. Reintenta.",
      } as const;
  }
  const attempt = { id, phase: "finish", submitted } as const;
  if (!attempts.isCurrent()) return { status: "failed" } as const;
  attempts.set(attempt);
  return attempt;
}

export async function saveClinicTemplate(
  data: FormData,
  intent: TemplateIntent,
  clinic: Clinic | undefined,
  attempts: Attempts,
): Promise<SaveResult> {
  const previous = attempts.current;
  // Disabled controls are absent from FormData. Only the recorded request
  // can be retried here, even if a newer draft is waiting.
  if (previous?.phase === "cleanup")
    return retrySavedCleanup(attempts, previous);
  const draft = { data, intent, clinic };
  const submitted = readSubmission(draft);
  if ("status" in submitted) return submitted;

  let attempt: UncertainSave;
  if (
    previous?.phase === "finish" &&
    matchesSubmission(previous.submitted, submitted)
  ) {
    attempt = previous;
  } else {
    if (previous && previous.phase !== "draft") {
      const cancelled = await cancelRequest(attempts, previous, draft);
      if (cancelled.status !== "cancelled") return cancelled;
    }
    const started = await begin(submitted, attempts);
    if ("status" in started) return started;
    attempt = started;
  }
  const result = await finishClinicSave(attempt.id, attempts.ownerId);
  if (result.status === "saved") {
    const next = committedSave(attempt, result);
    attempts.set(next.attempt);
    return next.result;
  }
  if (result.reset) {
    const cancelled = await cancelRequest(attempts, attempt, draft);
    if (cancelled.status !== "cancelled" && cancelled.status !== "failed")
      return cancelled;
  }
  return result;
}
