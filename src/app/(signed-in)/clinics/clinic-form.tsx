import {
  useClearDraft,
  useDraftState,
  useDraftFocus,
} from "../_components/continuity-drafts";
import { notifyDataChanged } from "../_components/data-invalidation";
import { useState, useRef, type ChangeEvent } from "react";
import {
  CLINIC_NAME_MAX_LENGTH,
  countClinicNameCharacters,
  type Clinic,
} from "@/lib/clinics/clinic";
import { Badge } from "@/lib/components/badge/badge";
import { Button } from "@/lib/components/button/button";
import { ClinicDeleteDialog } from "./_components/clinic-delete-dialog";
import { DecimalInput } from "@/lib/components/decimal-input/decimal-input";
import { FormPanel } from "@/lib/components/form-panel/form-panel";
import { SegmentedControl } from "@/lib/components/segmented-control/segmented-control";
import { TextInput } from "@/lib/components/text-input/text-input";
import type { SaveError } from "./clinic-save-state";
import type { ClinicDeleteResult } from "./delete-clinic";
import { useClinicSave } from "./_components/use-clinic-save";
import { ClinicTemplateField } from "./clinic-template-field";

const saveMessages = {
  "cleanup-before-draft":
    "El intento anterior ya está guardado. Los cambios actuales y cualquier PDF nuevo siguen sin guardar. Pulsa Guardar para reintentar la limpieza. Después podrás guardar estos cambios.",
  draft:
    "El intento anterior ya está guardado. Los cambios actuales y cualquier PDF nuevo siguen sin guardar. Pulsa Guardar cambios pendientes para guardarlos.",
  cleanup:
    "La clínica y su plantilla están guardadas. Queda pendiente borrar el archivo anterior. Pulsa Guardar para reintentar la limpieza.",
};

const stateOptions = [
  { value: "active", label: "Activa" },
  { value: "inactive", label: "Inactiva" },
];

export function ClinicForm({
  clinic: initialClinic,
  ownerId,
  deletion,
  onCancel,
  onSaved,
}: {
  clinic?: Clinic;
  ownerId: string;
  deletion?: {
    remove: (clinic: Clinic) => Promise<ClinicDeleteResult>;
    onDeleted: () => void;
  };
  onCancel: (error?: SaveError) => void;
  onSaved: () => void;
}) {
  const draftKey = `clinic-form:${initialClinic?.id ?? "new"}`;

  const clearDraft = useClearDraft();
  const save = useClinicSave({
    draftKey,
    initialClinic,
    ownerId,
    onCancel,
    onSaved,
  });
  const {
    clinic,
    nameInput,
    percentageInput,
    clearFieldError,
    pending,
    error,
    cleanup,
    notice,
  } = save;
  const fieldErrors = error?.status === "invalid" ? error : undefined;
  const [deleteStage, setDeleteStage] = useState<
    "edit" | "confirm" | "cancelled" | "linked-activity" | "missing"
  >("edit");
  const deleteButton = useRef<HTMLButtonElement>(null);
  const linkedActivityMessage = useRef<HTMLParagraphElement>(null);
  useDraftFocus(nameInput, draftKey);
  const [name, setName] = useDraftState(`${draftKey}:name`, clinic?.name ?? "");
  const [percentage, setPercentage] = useDraftState(
    `${draftKey}:percentage`,
    clinic
      ? (clinic.percentageBasisPoints / 100).toFixed(2).replace(".", ",")
      : "",
  );
  function handleNameChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    let value = input.value;
    if (countClinicNameCharacters(value) > CLINIC_NAME_MAX_LENGTH) {
      // Preserve text after the insertion point when a paste or edit exceeds the limit.
      const cursor = input.selectionEnd ?? value.length;
      const suffix = [...value.slice(cursor)].slice(0, CLINIC_NAME_MAX_LENGTH);
      const remaining = CLINIC_NAME_MAX_LENGTH - suffix.length;
      const prefix = [...value.slice(0, cursor)].slice(0, remaining).join("");
      value = prefix + suffix.join("");
      input.value = value;
      input.setSelectionRange(prefix.length, prefix.length);
    }
    if (value !== name) {
      setName(value);
      clearFieldError("nameError");
    }
  }

  return (
    <>
      <FormPanel
        presentation="modal"
        open={deleteStage !== "confirm"}
        title={clinic ? "Editar clínica" : "Nueva clínica"}
        description={
          clinic
            ? "Actualiza el nombre, el porcentaje por defecto o el estado del centro."
            : "Añade el nombre y el porcentaje por defecto del centro."
        }
        initialFocusRef={
          deleteStage === "linked-activity"
            ? linkedActivityMessage
            : deleteStage === "cancelled"
              ? deleteButton
              : nameInput
        }
        noValidate
        onSubmit={() => {
          if (deleteStage !== "confirm") return save.submit();
        }}
        onCancel={save.cancel}
        pending={pending}
        saveLabel={
          notice === "draft" ? "Guardar cambios pendientes" : "Guardar"
        }
        cancelLabel={notice === "draft" ? "Descartar cambios" : "Cancelar"}
        error={
          error?.status === "failed"
            ? (error.message ??
              "Vuelve a intentarlo. Los datos introducidos siguen en el formulario.")
            : error?.status === "missing"
              ? "Esta clínica ya no está disponible. Puedes copiar los datos introducidos antes de cerrar el formulario."
              : undefined
        }
      >
        {notice && (
          <p
            role="status"
            className="rounded-lg bg-surface-container-low p-3 text-sm"
          >
            {saveMessages[notice]}
            <Button variant="tertiary" onClick={save.closeNotice}>
              {notice !== "cleanup" ? "Descartar cambios y cerrar" : "Cerrar"}
            </Button>
          </p>
        )}
        <fieldset
          disabled={cleanup}
          className="m-0 min-w-0 space-y-5 border-0 p-0"
        >
          <TextInput
            ref={nameInput}
            name="name"
            label="Nombre de la clínica"
            value={name}
            onChange={handleNameChange}
            help={`${countClinicNameCharacters(name)}/${CLINIC_NAME_MAX_LENGTH} caracteres`}
            required
            error={fieldErrors?.nameError}
          />
          <DecimalInput
            ref={percentageInput}
            name="percentage"
            label="Porcentaje por defecto"
            help={
              clinic
                ? "Entre 0 y 100, con hasta dos decimales. Las actividades existentes conservan su porcentaje."
                : "Entre 0 y 100, con hasta dos decimales."
            }
            value={percentage}
            onValueChange={(value) => {
              setPercentage(value);
              clearFieldError("percentageError");
            }}
            min="0"
            max="100"
            adornment="%"
            required
            error={fieldErrors?.percentageError}
          />
          <ClinicTemplateField
            stored={clinic?.template}
            draft={save.templateDraft}
            disabled={pending || cleanup}
            onChange={save.setTemplateDraft}
          />
          {clinic ? (
            <div className="space-y-2">
              <SegmentedControl
                label="Estado del centro"
                name="active"
                options={stateOptions}
                value={save.active}
                onValueChange={save.setActive}
              />
              <p className="text-sm leading-6 text-on-surface-variant">
                Las clínicas inactivas conservan su actividad existente y no
                permiten registrar nuevas actividades.
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-sm text-on-surface-variant">
              <span>Estado inicial</span>
              <Badge variant="active" dot>
                Activa
              </Badge>
            </div>
          )}
          {clinic && deletion && (
            <div className="mt-6 space-y-2">
              {deleteStage === "linked-activity" ? (
                <p
                  ref={linkedActivityMessage}
                  tabIndex={-1}
                  className="rounded-lg bg-surface-container-low p-3 text-sm leading-6 text-on-surface"
                >
                  Esta clínica tiene actividad registrada y no se puede
                  eliminar. Puedes desactivarla para dejar de registrar
                  actividad y conservar su historial.
                </p>
              ) : (
                <Button
                  ref={deleteButton}
                  variant="destructive"
                  disabled={error?.status === "missing"}
                  aria-haspopup="dialog"
                  onClick={() => setDeleteStage("confirm")}
                >
                  Eliminar clínica
                </Button>
              )}
            </div>
          )}
        </fieldset>
      </FormPanel>

      {clinic && deletion && deleteStage === "confirm" && (
        <ClinicDeleteDialog
          clinic={clinic}
          remove={deletion.remove}
          onReturn={(outcome) => {
            if (outcome === "missing") save.reportMissing();
            setDeleteStage(outcome);
          }}
          onDeleted={() => {
            clearDraft(draftKey);
            notifyDataChanged();
            deletion.onDeleted();
          }}
        />
      )}
    </>
  );
}
