import { useEffect, useRef, useState } from "react";
import type { Clinic } from "@/lib/clinics/clinic";
import { defineDraft, useDraft } from "../../_components/continuity-drafts";
import type { TemplateIntent } from "../clinic-write";
import { useNotifyDataChanged } from "../../_components/signed-in-history-guard";
import type { TemplateDraft } from "../clinic-template-field";
import {
  previousTemplateUnavailable,
  startAction,
  saveNotice,
  settleAction,
  type SaveState,
  type SaveResult,
  type SaveError,
  type ClinicSaveAttempt,
} from "../clinic-save-state";
import { saveClinicTemplate, cancelTemplateAttempt } from "../template-save";

type ClinicFormDraft = {
  clinic?: Clinic;
  name: string;
  percentage: string;
  active: string;
  intent: TemplateIntent;
  needsSelection: boolean;
  previousUnavailable: boolean;
  attempt: ClinicSaveAttempt | null;
};
const clinicDraft = defineDraft<ClinicFormDraft>();

export function useClinicSave({
  initialClinic,
  ownerId,
  onCancel,
  onSaved,
  onCompletedAway,
}: {
  initialClinic?: Clinic;
  ownerId: string;
  onCancel: (error?: SaveError) => void;
  onSaved: () => void;
  onCompletedAway?: () => void;
}) {
  const notifyDataChanged = useNotifyDataChanged();
  const nameInput = useRef<HTMLInputElement>(null);
  const draft = useDraft(
    clinicDraft,
    (): ClinicFormDraft => ({
      clinic: initialClinic,
      name: initialClinic?.name ?? "",
      percentage: initialClinic
        ? (initialClinic.percentageBasisPoints / 100)
            .toFixed(2)
            .replace(".", ",")
        : "",
      active: initialClinic?.active === false ? "inactive" : "active",
      intent: { kind: "keep" },
      needsSelection: false,
      previousUnavailable: false,
      attempt: null,
    }),
    { target: initialClinic?.id, input: nameInput },
  );
  const {
    clinic,
    active,
    attempt,
    intent,
    needsSelection,
    previousUnavailable,
  } = draft.value;
  function change(values: Partial<ClinicFormDraft>) {
    return draft.update((current) => ({ ...current, ...values }));
  }
  // Persist the selection and unresolved choices. Validation progress and
  // messages belong only to the mounted editor.
  const [feedback, setFeedback] = useState<Omit<TemplateDraft, "intent">>(
    () => ({
      pending: false,
      rejection: needsSelection
        ? "Vuelve a seleccionar el PDF para completar su validación."
        : undefined,
      recoveryError: previousUnavailable
        ? previousTemplateUnavailable
        : undefined,
    }),
  );
  const templateDraft = { intent, ...feedback };
  function setTemplateDraft({ intent, ...feedback }: TemplateDraft) {
    if (!draft.isCurrent()) return;
    setFeedback(feedback);
    change({
      intent,
      needsSelection: feedback.pending || !!feedback.rejection,
      previousUnavailable: !!feedback.recoveryError,
    });
  }
  const [state, setState] = useState<SaveState>({ phase: "editing" });
  // Block a second activation even before the pending controls render.
  const current = useRef(state);
  const pending = state.phase === "saving" || state.phase === "cancelling";
  const notice = saveNotice(attempt);
  const cleanup = attempt?.phase === "cleanup";
  const error = state.phase === "editing" ? state.error : undefined;
  const percentageInput = useRef<HTMLInputElement>(null);
  const focusError = useRef<"name" | "percentage" | null>(null);

  useEffect(() => {
    if (pending) return;
    if (focusError.current === "name") nameInput.current?.focus();
    else if (focusError.current === "percentage")
      percentageInput.current?.focus();
    focusError.current = null;
  }, [pending, state]);

  function update(next: SaveState) {
    current.current = next;
    setState(next);
  }

  function clearFieldError(field: "nameError" | "percentageError") {
    if (error?.status === "invalid" && error[field])
      update({ phase: "editing", error: { ...error, [field]: undefined } });
  }

  function close(saved: boolean) {
    draft.clear();
    if (saved) onSaved();
    else onCancel(error);
  }

  async function run(action: "save" | "cancel") {
    const form = nameInput.current?.form;
    if (!form) return;
    if (
      action === "save" &&
      !cleanup &&
      (templateDraft.pending ||
        templateDraft.rejection ||
        templateDraft.recoveryError)
    )
      return;
    const next = startAction(current.current, action);
    if (!next) return;
    const data = new FormData(form);
    // Capture the submitted revision, including each request checkpoint.
    // Focus changes keep it valid, but newer input gets its own revision.
    let complete = change({ attempt }) ?? draft.complete;
    const attempts = {
      ownerId,
      current: attempt,
      isCurrent: draft.isCurrent,
      set(attempt: ClinicSaveAttempt | null) {
        complete = change({ attempt }) ?? complete;
      },
    };
    update(next);
    let result: SaveResult;
    try {
      result =
        action === "save"
          ? await saveClinicTemplate(
              data,
              templateDraft.intent,
              clinic,
              attempts,
            )
          : await cancelTemplateAttempt(attempts, {
              data,
              clinic,
              intent: templateDraft.intent,
            });
    } catch {
      result = {
        status: "failed",
        message:
          action === "cancel"
            ? "No se pudo confirmar el resultado del intento. Reintenta Cancelar o Guardar para comprobarlo."
            : undefined,
      };
    }
    if (
      result.status === "recovered" ||
      result.status === "retained" ||
      result.status === "saved"
    )
      notifyDataChanged();
    if (!draft.isCurrent()) {
      if (
        (result.status === "saved" || result.status === "cancelled") &&
        complete()
      ) {
        onCompletedAway?.();
      }
      return;
    }
    update(settleAction(result));
    switch (result.status) {
      case "recovered":
        change({ clinic: result.clinic });
        setTemplateDraft({
          intent: result.intent,
          pending: false,
          recoveryError: result.templateError,
        });
        break;
      case "saved":
        close(true);
        break;
      case "cancelled":
        close(false);
        break;
      case "invalid":
        focusError.current = result.nameError ? "name" : "percentage";
        break;
    }
  }
  return {
    clinic,
    active,
    name: draft.value.name,
    percentage: draft.value.percentage,
    change,
    clear: draft.clear,
    templateDraft,
    setTemplateDraft,
    nameInput,
    percentageInput,
    pending,
    cleanup,
    notice,
    error,
    clearFieldError,
    submit: () => run("save"),
    cancel: () => run("cancel"),
    closeNotice: () => close(notice === "cleanup"),
    reportMissing: () =>
      update({ phase: "editing", error: { status: "missing" } }),
  };
}
