import { useEffect, useRef, useState } from "react";
import type { Clinic } from "@/lib/clinics/clinic";
import {
  useClearDraft,
  useDraftState,
} from "../../_components/continuity-drafts";
import { notifyDataChanged } from "../../_components/data-invalidation";
import {
  initialTemplateDraft,
  type TemplateDraft,
} from "../clinic-template-field";
import {
  startAction,
  saveNotice,
  settleAction,
  type SaveState,
  type SaveResult,
  type SaveError,
  type ClinicSaveAttempt,
} from "../clinic-save-state";
import { saveClinicTemplate, cancelTemplateAttempt } from "../template-save";

export function useClinicSave({
  draftKey,
  initialClinic,
  ownerId,
  onCancel,
  onSaved,
}: {
  draftKey: string;
  initialClinic?: Clinic;
  ownerId: string;
  onCancel: (error?: SaveError) => void;
  onSaved: () => void;
}) {
  const clearDraft = useClearDraft();
  const [clinic, setClinic] = useDraftState(`${draftKey}:base`, initialClinic);
  const [active, setActive] = useDraftState(
    `${draftKey}:active`,
    clinic?.active === false ? "inactive" : "active",
  );
  const [templateDraft, setTemplateDraft] = useDraftState<TemplateDraft>(
    `${draftKey}:template`,
    initialTemplateDraft,
  );
  const [attempt, setAttempt] = useDraftState<ClinicSaveAttempt | null>(
    `${draftKey}:attempt`,
    null,
  );
  const [state, setState] = useState<SaveState>({ phase: "editing" });
  // Block a second activation even before the pending controls render.
  const current = useRef(state);
  const pending = state.phase === "saving" || state.phase === "cancelling";
  const notice = saveNotice(attempt);
  const cleanup = attempt?.phase === "cleanup";
  const error = state.phase === "editing" ? state.error : undefined;
  const nameInput = useRef<HTMLInputElement>(null);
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
    clearDraft(draftKey);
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
    const attempts = { ownerId, current: attempt, set: setAttempt };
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
    update(settleAction(result));
    switch (result.status) {
      case "recovered":
        setClinic(result.clinic);
        setTemplateDraft({
          intent: result.intent,
          pending: false,
          recoveryError: result.templateError,
        });
        notifyDataChanged();
        break;
      case "retained":
        notifyDataChanged();
        break;
      case "saved":
        notifyDataChanged();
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
    setActive,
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
