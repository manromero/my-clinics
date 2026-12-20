import { percentageForWrite } from "@/lib/money";
import { isTemplateId } from "@/lib/identifiers";
import { createClient } from "@supabase/supabase-js";
import { publicSupabaseConfig } from "@/lib/supabase/public-config";
import type { Clinic } from "@/lib/clinics/clinic";
import {
  readClinicFields,
  type TemplateIntent,
  type ClinicSaveResult,
} from "./clinic-write";
import {
  beginClinicSave,
  cancelClinicSave,
  finishClinicSave,
} from "./template-actions";

// Held by ContinuityDrafts only: no file, capability or request enters web storage.
export type ClinicSaveAttempt = {
  id: string;
  signature: string;
  phase: "begin" | "finish" | "saved" | "draft";
  submitted?: {
    name: string;
    percentageBasisPoints: number;
    active: boolean;
    mode: TemplateIntent["kind"];
    template?: Clinic["template"];
  };
  submittedFile?: File;
  base?: Clinic;
  committed?: Clinic;
  newerDraft?: boolean;
};

async function retrySavedCleanup(
  attempts: Attempts,
): Promise<ClinicSaveResult> {
  const attempt = attempts.current!;
  try {
    const result = await finishClinicSave(attempt.id, attempts.ownerId);
    if (result.status === "saved") {
      const saved = rememberSaved(attempts, result);
      if (!result.cleanupPending && saved.status === "saved")
        attempts.set(null);
      return saved;
    }
  } catch {
    // A recorded successful Save stays successful even if its cleanup retry
    // loses a response. Keep the UUID and committed controls locked for retry.
  }
  return pendingResult(attempts);
}
type Attempts = {
  ownerId: string;
  current: ClinicSaveAttempt | null;
  set: (value: ClinicSaveAttempt | null) => void;
};

function pendingResult(attempts: Attempts): ClinicSaveResult {
  const attempt = attempts.current!;
  return attempt.newerDraft && attempt.committed
    ? {
        status: "recovered",
        clinic: attempt.committed,
        cleanupPending: attempt.phase === "saved",
      }
    : { status: "saved", cleanupPending: true };
}

function rememberSaved(
  attempts: Attempts,
  result: Extract<
    Awaited<ReturnType<typeof finishClinicSave>>,
    { status: "saved" }
  >,
): ClinicSaveResult {
  const attempt = attempts.current!;
  const snapshot = attempt.submitted;
  const target = result.target;
  const committed =
    target && snapshot
      ? {
          id: target.id,
          revision: target.revision,
          name: snapshot.name,
          percentageBasisPoints: snapshot.percentageBasisPoints,
          active: snapshot.active,
          template:
            target.templateId && snapshot.template
              ? { ...snapshot.template, id: target.templateId }
              : undefined,
        }
      : attempt.committed;
  if (attempt.newerDraft) {
    attempts.set({
      ...attempt,
      committed,
      phase: result.cleanupPending ? "saved" : "draft",
    });
    if (!committed)
      return {
        status: "failed",
        message:
          "El intento anterior ya se guardó. Conserva tus cambios: no se pudo recuperar su versión para guardarlos.",
      };
    return pendingResult(attempts);
  }
  if (result.cleanupPending)
    attempts.set({ ...attempt, committed, phase: "saved" });
  // Cancel can discover a cleaned outcome while a caller is comparing drafts.
  // Keep that identity until the form decides whether to close or retain edits.
  return result;
}

type CurrentDraft = { data: FormData; intent: TemplateIntent; clinic?: Clinic };
function changedSinceSubmission(
  attempt: ClinicSaveAttempt,
  draft: CurrentDraft,
) {
  if (!attempt.submitted) return false;
  const fields = readClinicFields(draft.data),
    previous = attempt.submitted;
  return (
    fields.status !== "valid" ||
    fields.name !== previous.name ||
    fields.percentageBasisPoints !== previous.percentageBasisPoints ||
    (draft.clinic ? draft.data.get("active") === "active" : true) !==
      previous.active ||
    draft.intent.kind !== previous.mode ||
    (draft.intent.kind === "replace" &&
      draft.intent.file !== attempt.submittedFile)
  );
}
function rebaseDraft(
  result: ClinicSaveResult,
  previous: ClinicSaveAttempt,
  draft?: CurrentDraft,
): ClinicSaveResult {
  if (result.status !== "recovered" || !draft) return result;
  let intent = draft.intent;
  if (intent.kind === "replace" && intent.file === previous.submittedFile)
    intent = { kind: "keep" };
  else if (intent.kind === "remove")
    intent = result.clinic.template ? { kind: "remove" } : { kind: "keep" };
  else if (
    intent.kind === "keep" &&
    !previous.base?.template &&
    result.clinic.template
  )
    intent = { kind: "remove" };
  else if (
    intent.kind === "keep" &&
    previous.base?.template?.id !== result.clinic.template?.id
  )
    return {
      ...result,
      intent,
      templateError:
        "Para volver a usar la plantilla anterior, selecciona de nuevo su PDF.",
    };
  return { ...result, intent };
}

export async function cancelTemplateAttempt(
  attempts: Attempts,
  draft?: CurrentDraft,
): Promise<
  ClinicSaveResult | { status: "cancelled"; cleanupPending: boolean }
> {
  if (!attempts.current)
    return { status: "cancelled" as const, cleanupPending: false };
  if (attempts.current.phase === "draft")
    return { status: "cancelled", cleanupPending: false };
  if (attempts.current.phase === "saved") return retrySavedCleanup(attempts);
  const previous = attempts.current;
  if (draft && changedSinceSubmission(previous, draft))
    attempts.set({ ...previous, newerDraft: true });
  const result = await cancelClinicSave(previous.id, attempts.ownerId);
  // Cancel can discover a committed Save whose response was lost. That outcome
  // has the same retained state as a successful response received by Guardar.
  if (result.status === "saved")
    return rebaseDraft(rememberSaved(attempts, result), previous, draft);
  if (result.status === "cancelled" && !result.cleanupPending)
    attempts.set(null);
  return result;
}

export async function saveClinicTemplate(
  data: FormData,
  intent: TemplateIntent,
  clinic: Clinic | undefined,
  attempts: Attempts,
): Promise<ClinicSaveResult> {
  // Disabled committed controls are intentionally absent from FormData. Cleanup
  // retries use only the recorded successful operation, never form fields/files.
  if (attempts.current?.phase === "saved") return retrySavedCleanup(attempts);
  const base =
    attempts.current?.phase === "draft"
      ? (attempts.current.committed ?? clinic)
      : clinic;
  const checked = readClinicFields(data);
  if (checked.status === "invalid") return checked;
  const state = base ? data.get("active") : "active";
  if (state !== "active" && state !== "inactive") return { status: "failed" };
  const file = intent.kind === "replace" ? intent.file : undefined;
  const sha256 = file
    ? Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await file.arrayBuffer()),
        ),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("")
    : undefined;
  const input = {
    clinicId: base?.id ?? null,
    revision: base?.revision ?? null,
    name: checked.name,
    percentage: percentageForWrite(checked.percentageBasisPoints),
    active: state === "active",
    mode: intent.kind,
    filename: file?.name,
    bytes: file?.size,
    sha256,
  };
  const signature = JSON.stringify(input);
  let attempt = attempts.current?.phase === "draft" ? null : attempts.current;
  if (
    attempt &&
    (attempt.signature !== signature || attempt.phase === "begin")
  ) {
    if (attempt.signature !== signature)
      attempts.set({ ...attempt, newerDraft: true });
    const cancelled = await cancelTemplateAttempt(attempts, {
      data,
      intent,
      clinic: base,
    });
    if (cancelled.status === "saved" || cancelled.status === "recovered")
      return cancelled;
    if (cancelled.status === "invalid" || cancelled.status === "missing")
      return cancelled;
    if (cancelled.status === "failed" || cancelled.cleanupPending)
      return {
        status: "failed",
        message:
          "No se pudo confirmar la cancelación del intento anterior. Reintenta para comprobar su resultado.",
      };
    attempt = null;
  }
  if (!attempt) {
    const id = crypto.randomUUID();
    if (!isTemplateId(id)) throw new Error("Invalid request UUID");
    attempt = {
      id,
      signature,
      phase: "begin",
      base,
      submitted: {
        name: input.name,
        percentageBasisPoints: checked.percentageBasisPoints,
        active: input.active,
        mode: input.mode,
        template:
          intent.kind === "replace"
            ? { id, name: intent.file.name }
            : intent.kind === "remove"
              ? undefined
              : base?.template,
      },
      submittedFile: file,
    };
    attempts.set(attempt);
    const begun = await beginClinicSave(
      { ...input, requestId: attempt.id },
      attempts.ownerId,
    );
    if (begun.status !== "ready") return begun;
    if (file) {
      const { uploadGrant, uploadPath } = begun.reservation;
      const config = publicSupabaseConfig();
      if (!config || !uploadGrant || !uploadPath) return { status: "failed" };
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
        };
    }
    attempt = { ...attempt, phase: "finish" };
    attempts.set(attempt);
  }
  const result = await finishClinicSave(attempt.id, attempts.ownerId);
  if (result.status === "saved") {
    const saved = rememberSaved(attempts, result);
    if (!result.cleanupPending && saved.status === "saved") attempts.set(null);
    return saved;
  }
  if (
    (result.status === "failed" || result.status === "invalid") &&
    result.reset
  ) {
    const cancelled = await cancelTemplateAttempt(attempts, {
      data,
      intent,
      clinic: base,
    });
    if (cancelled.status === "saved" || cancelled.status === "recovered")
      return cancelled;
  }
  return result;
}
