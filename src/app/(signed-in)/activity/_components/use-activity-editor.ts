import {
  useDraftState,
  useClearDraft,
} from "../../_components/continuity-drafts";
import { notifyDataChanged } from "../../_components/data-invalidation";
import { useContext, useEffect, useRef, useState } from "react";
import { ConcealSignedInContent } from "../../_components/signed-in-history-guard";
import type { ActivityDraft } from "@/lib/activity/activity-entry";
import { formatActivityDate } from "../_lib/activity-format";
import { monthKey } from "@/lib/monthly-scope/monthly-scope";
import type { ActivityRow, ActivityViewData } from "@/lib/activity/activity";
import type { ActivityRowAction } from "./activity-row-actions";
import { LastCreatedClinic } from "./activity-visit";

type Operation =
  { kind: "create" } | { kind: "edit" | "delete"; row: ActivityRow };

const writeErrors = {
  invalid:
    "Revisa la fecha, la clínica y los importes antes de volver a guardar.",
  "clinic-unavailable":
    "Esta clínica ya no está disponible. Selecciona otra clínica o vuelve a intentarlo si se reactiva.",
  "activity-unavailable":
    "El registro ya no está disponible. Recarga la actividad para actualizar la lista.",
  "edit-unavailable":
    "El registro o la clínica ya no están disponibles para este cambio. Revisa la clínica o cancela y recarga la actividad.",
  failed:
    "Vuelve a intentarlo. Los datos introducidos siguen en el formulario.",
};

function savedNotice(scope: ActivityViewData["scope"], draft: ActivityDraft) {
  const changedMonth = !draft.date.startsWith(`${monthKey(scope)}-`);
  const changedClinic =
    scope.clinicId !== null && scope.clinicId !== draft.clinicId;
  if (changedMonth && changedClinic) {
    return {
      message: `Actividad guardada con fecha ${formatActivityDate(draft.date)} en otra clínica. Cambia el periodo y el filtro para verla.`,
      leavesScope: true,
    };
  }
  if (changedMonth) {
    return {
      message: `Actividad guardada con fecha ${formatActivityDate(draft.date)}. Cambia el periodo para verla.`,
      leavesScope: true,
    };
  }
  if (changedClinic) {
    return {
      message:
        "Actividad guardada en otra clínica. Cambia el filtro para verla.",
      leavesScope: true,
    };
  }
  return { message: "Actividad guardada.", leavesScope: false };
}

type ActivityOutcome = "saved" | "session-changed" | keyof typeof writeErrors;
export type ActivityActions = {
  saveActivityAction: (
    draft: ActivityDraft,
    id?: string,
  ) => Promise<ActivityOutcome>;
  deleteActivityAction: (id: string) => Promise<ActivityOutcome>;
};

export function useActivityEditor(
  scope: ActivityViewData["scope"],
  ownerId: string,
  { saveActivityAction, deleteActivityAction }: ActivityActions,
) {
  const conceal = useContext(ConcealSignedInContent);
  const { lastCreatedClinic, rememberClinic } = useContext(LastCreatedClinic);
  const [operation, setOperation] = useDraftState<Operation | null>(
    "activity-operation",
    null,
  );
  const clearDraft = useClearDraft();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const returnFocus = useRef<HTMLElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const row = operation && "row" in operation ? operation.row : undefined;
  const deleting = operation?.kind === "delete";

  useEffect(() => {
    if (operation || !returnFocus.current) return;
    const trigger = returnFocus.current;
    returnFocus.current = null;
    if (trigger.isConnected && trigger.getClientRects().length) {
      trigger.focus();
    } else {
      listHeading.current?.focus();
    }
  }, [operation]);

  function openOperation(next: Operation, trigger: HTMLButtonElement) {
    returnFocus.current = trigger;
    setNotice("");
    setError(undefined);
    setOperation(next);
  }

  const openRowAction: ActivityRowAction = (kind, row, trigger) => {
    openOperation({ kind, row }, trigger);
  };

  function closeOperation() {
    if (!inFlight.current) {
      clearDraft("activity-form:");
      setOperation(null);
    }
  }

  async function write(
    action: () => Promise<ActivityOutcome>,
    success: { message: string; leavesScope: boolean },
    failure: string,
    onSaved?: () => void,
  ) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(undefined);
    try {
      const result = await action();
      if (result === "session-changed") {
        conceal();
        window.location.reload();
        return;
      }
      if (result !== "saved") {
        setError(
          result === "failed" || (deleting && result === "invalid")
            ? failure
            : writeErrors[result],
        );
        return;
      }

      clearDraft("activity-form:");
      notifyDataChanged();
      onSaved?.();
      // The old row can remain mounted until the refreshed list streams in.
      if (row && success.leavesScope) returnFocus.current = listHeading.current;
      setNotice(success.message);
      setOperation(null);
    } catch {
      setError(failure);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  function save(draft: ActivityDraft) {
    if (!operation || deleting) return;
    return write(
      () => saveActivityAction(draft, row?.id),
      savedNotice(scope, draft),
      writeErrors.failed,
      operation.kind === "create"
        ? () => rememberClinic({ ownerId, clinicId: draft.clinicId })
        : undefined,
    );
  }

  function confirmDelete() {
    if (!deleting || !row) return;
    return write(
      () => deleteActivityAction(row.id),
      { message: "Actividad eliminada.", leavesScope: true },
      "Vuelve a intentarlo para eliminar el registro.",
    );
  }

  return {
    operation,
    row,
    deleting,
    pending,
    error,
    notice,
    listHeading,
    openRowAction,
    openOperation,
    closeOperation,
    save,
    confirmDelete,
    lastCreatedClinicId:
      lastCreatedClinic?.ownerId === ownerId
        ? lastCreatedClinic.clinicId
        : undefined,
  };
}
