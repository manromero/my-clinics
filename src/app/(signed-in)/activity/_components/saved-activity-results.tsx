"use client";

import { destinations } from "@/lib/navigation";
import type { ReactNode } from "react";
import { useActivityEditor, type ActivityActions } from "./use-activity-editor";
import { ActionLink } from "@/lib/components/action-link/action-link";
import { Alert } from "@/lib/components/alert/alert";
import { Button } from "@/lib/components/button/button";
import { ConfirmDialog } from "@/lib/components/confirm-dialog/confirm-dialog";
import { formatEuroCents } from "@/lib/format/amounts";
import { formatActivityDate } from "../_lib/activity-format";
import type { ActivityRow, ActivityViewData } from "@/lib/activity/activity";
import { ActivityForm } from "./activity-form";
import { ActivityResults } from "./activity-results";

export function SavedActivityResults({
  data,
  ownerId,
  lastEntered,
  saveActivityAction,
  deleteActivityAction,
  pagination,
}: ActivityActions & {
  data: ActivityViewData;
  ownerId: string;
  lastEntered?: ActivityRow["date"];
  pagination?: ReactNode;
}) {
  const { scope, clinicOptions, canCreate } = data;
  const {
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
    lastCreatedClinicId,
  } = useActivityEditor(scope, ownerId, {
    saveActivityAction,
    deleteActivityAction,
  });
  return (
    <>
      {!canCreate && (
        <Alert title="No hay clínicas activas" variant="warning">
          <p>
            Crea una clínica o reactiva una existente para registrar actividad.
          </p>
          <ActionLink href={destinations.clinics.href}>
            Ir a Clínicas
          </ActionLink>
        </Alert>
      )}
      <ActivityResults
        data={data}
        listHeading={listHeading}
        onAction={openRowAction}
        pagination={pagination}
        toolbar={
          <Button
            aria-haspopup="dialog"
            disabled={!canCreate}
            onClick={(event) =>
              openOperation({ kind: "create" }, event.currentTarget)
            }
          >
            Nueva actividad
          </Button>
        }
        notice={
          <div
            role="status"
            aria-atomic="true"
            className={
              notice
                ? "mb-4 rounded-lg bg-success-container px-4 py-3 text-label text-success xl:mx-6"
                : "sr-only"
            }
          >
            {notice}
          </div>
        }
      />
      {deleting && row && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) closeOperation();
          }}
          title="Eliminar actividad"
          description="Se eliminará este registro y se actualizarán los totales del periodo."
          confirmLabel="Eliminar"
          pendingLabel="Eliminando…"
          destructive
          pending={pending}
          error={error}
          onConfirm={confirmDelete}
        >
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg bg-surface-container-low p-4 text-sm [&>dt]:font-semibold">
            <dt>Fecha</dt>
            <dd>{formatActivityDate(row.date)}</dd>
            <dt>Clínica</dt>
            <dd>{clinicOptions.find(({ id }) => id === row.clinicId)?.name}</dd>
            <dt>Importe</dt>
            <dd>{formatEuroCents(row.priceCents)}</dd>
          </dl>
        </ConfirmDialog>
      )}
      {operation && !deleting && (
        <ActivityForm
          row={row}
          scope={scope}
          clinics={clinicOptions}
          lastCreatedClinicId={lastCreatedClinicId}
          lastEntered={lastEntered}
          pending={pending}
          error={error}
          onSave={save}
          onCancel={closeOperation}
        />
      )}
    </>
  );
}
