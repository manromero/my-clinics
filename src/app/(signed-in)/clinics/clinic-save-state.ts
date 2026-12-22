import type { Clinic } from "@/lib/clinics/clinic";
import {
  readClinicFields,
  type ClinicSavedTarget,
  type InvalidClinicFields,
  type TemplateIntent,
} from "./clinic-write";

export type ClinicDraft = {
  data: FormData;
  intent: TemplateIntent;
  clinic?: Clinic;
};

export type Submission = {
  name: string;
  percentageBasisPoints: number;
  active: boolean;
  intent: TemplateIntent;
  base?: Clinic;
};

export type UncertainSave = {
  phase: "begin" | "finish";
  id: string;
  submitted: Submission;
};

// Only the checkpoint survives navigation. Cleanup needs no input or file.
export type ClinicSaveAttempt =
  | UncertainSave
  | { phase: "cleanup"; id: string; next: "close" | "draft" }
  | { phase: "draft" };

export function saveNotice(
  attempt: ClinicSaveAttempt | null,
): "draft" | "cleanup-before-draft" | "cleanup" | null {
  if (attempt?.phase === "draft") return "draft";
  if (attempt?.phase === "cleanup")
    return attempt.next === "draft" ? "cleanup-before-draft" : "cleanup";
  return null;
}

export type SaveError =
  | InvalidClinicFields
  | { status: "failed"; message?: string }
  | { status: "missing" };

export type SaveResult =
  | SaveError
  | { status: "cancelled" }
  | { status: "saved" }
  | { status: "retained" }
  | {
      status: "recovered";
      clinic: Clinic;
      intent: TemplateIntent;
      templateError?: string;
    };

export type SaveState =
  | { phase: "editing"; error?: SaveError }
  | { phase: "saving" | "cancelling" }
  | { phase: "saved" | "cancelled" };

export function startAction(
  state: SaveState,
  action: "save" | "cancel",
): SaveState | null {
  if (state.phase !== "editing") return null;
  return { phase: action === "save" ? "saving" : "cancelling" };
}

export function settleAction(result: SaveResult): SaveState {
  switch (result.status) {
    case "saved":
    case "cancelled":
      return { phase: result.status };
    case "retained":
    case "recovered":
      return { phase: "editing" };
    default:
      return { phase: "editing", error: result };
  }
}

export function readSubmission({
  data,
  intent,
  clinic,
}: ClinicDraft): Submission | SaveError {
  const fields = readClinicFields(data);
  if (fields.status === "invalid") return fields;
  const state = clinic ? data.get("active") : "active";
  if (state !== "active" && state !== "inactive") return { status: "failed" };
  return {
    name: fields.name,
    percentageBasisPoints: fields.percentageBasisPoints,
    active: state === "active",
    intent,
    base: clinic,
  };
}

export function matchesSubmission(
  previous: Submission,
  current: Submission | SaveError,
) {
  return (
    !("status" in current) &&
    current.name === previous.name &&
    current.percentageBasisPoints === previous.percentageBasisPoints &&
    current.active === previous.active &&
    current.intent.kind === previous.intent.kind &&
    (current.intent.kind !== "replace" ||
      (previous.intent.kind === "replace" &&
        current.intent.file === previous.intent.file))
  );
}

export const previousTemplateUnavailable =
  "Para volver a usar la plantilla anterior, selecciona de nuevo su PDF.";

function recoverDraft(
  previous: Submission,
  target: ClinicSavedTarget,
  intent: TemplateIntent,
): Extract<SaveResult, { status: "recovered" }> {
  const { name, percentageBasisPoints, active, base } = previous;
  const filename =
    previous.intent.kind === "replace"
      ? previous.intent.file.name
      : base?.template?.name;
  const clinic: Clinic = {
    id: target.id,
    revision: target.revision,
    name,
    percentageBasisPoints,
    active,
    template:
      target.templateId && filename
        ? { id: target.templateId, name: filename }
        : undefined,
  };
  const recovered = { status: "recovered" as const, clinic };
  if (intent.kind === "replace")
    return {
      ...recovered,
      intent:
        previous.intent.kind === "replace" &&
        intent.file === previous.intent.file
          ? { kind: "keep" }
          : intent,
    };
  if (intent.kind === "remove" || !base?.template)
    return {
      ...recovered,
      intent: clinic.template ? { kind: "remove" } : { kind: "keep" },
    };
  if (base.template.id !== clinic.template?.id)
    return {
      ...recovered,
      intent,
      templateError: previousTemplateUnavailable,
    };
  return { ...recovered, intent };
}

type Transition = { attempt: ClinicSaveAttempt | null; result: SaveResult };

export function committedSave(
  attempt: UncertainSave,
  receipt: { target: ClinicSavedTarget; cleanupPending: boolean },
  draft?: ClinicDraft,
): Transition {
  if (draft && !matchesSubmission(attempt.submitted, readSubmission(draft))) {
    return {
      attempt: receipt.cleanupPending
        ? { phase: "cleanup", id: attempt.id, next: "draft" }
        : { phase: "draft" },
      result: recoverDraft(attempt.submitted, receipt.target, draft.intent),
    };
  }
  return receipt.cleanupPending
    ? {
        attempt: { phase: "cleanup", id: attempt.id, next: "close" },
        result: { status: "retained" },
      }
    : { attempt: null, result: { status: "saved" } };
}

export function afterCleanup(
  attempt: Extract<ClinicSaveAttempt, { phase: "cleanup" }>,
  complete: boolean,
): Transition {
  if (!complete) return { attempt, result: { status: "retained" } };
  return attempt.next === "draft"
    ? { attempt: { phase: "draft" }, result: { status: "retained" } }
    : { attempt: null, result: { status: "saved" } };
}
