"use client";

import { defineDraft, useDraft } from "../_components/continuity-drafts";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Clinic } from "@/lib/clinics/clinic";
import { Alert } from "@/lib/components/alert/alert";
import { Badge } from "@/lib/components/badge/badge";
import { Button } from "@/lib/components/button/button";
import { EmptyState } from "@/lib/components/empty-state/empty-state";
import { Surface } from "@/lib/components/surface/surface";
import { ClinicForm } from "./clinic-form";
import { LoadError } from "../_components/load-error";
import { deleteClinic } from "./delete-clinic";

const percentageFormat = new Intl.NumberFormat("es-ES", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function ClinicIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-5"
    >
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M12 8v8m-4-4h8" />
    </svg>
  );
}

const editedClinic = defineDraft<Clinic | null>();

export function ClinicList({
  clinics,
  ownerId,
}: {
  clinics: Clinic[] | null;
  ownerId: string;
}) {
  const router = useRouter();
  const {
    value: editing,
    update,
    clear,
    complete,
  } = useDraft(editedClinic, () => null);
  const [notice, setNotice] = useState<"saved" | "deleted" | null>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (notice === "deleted") confirmation.current?.focus();
  }, [notice]);
  const hasClinics = clinics !== null && clinics.length > 0;

  return (
    <section
      aria-labelledby={hasClinics ? "clinics-list" : undefined}
      className="space-y-4"
    >
      {hasClinics && (
        <h2 id="clinics-list" className="font-headline text-title">
          Todas las clínicas
        </h2>
      )}
      {hasClinics && clinics.every((clinic) => !clinic.active) && (
        <Alert title="Todas las clínicas están inactivas">
          No hay clínicas activas disponibles para registrar nueva actividad.
        </Alert>
      )}
      {notice && (
        <Alert
          ref={confirmation}
          tabIndex={-1}
          title={notice === "saved" ? "Cambios guardados" : "Clínica eliminada"}
          variant="success"
          announcement="polite"
        >
          {notice === "saved" ? "La clínica se ha actualizado." : undefined}
        </Alert>
      )}
      {editing && (
        <ClinicForm
          key={editing.id}
          ownerId={ownerId}
          onCompletedAway={complete}
          clinic={editing}
          deletion={{
            remove: (clinic) =>
              deleteClinic(clinic.id, ownerId, clinic.template?.id),
            onDeleted: () => {
              clear();
              setNotice("deleted");
            },
          }}
          onCancel={(result) => {
            clear();
            if (result?.status === "missing") router.refresh();
          }}
          onSaved={() => {
            clear();
            setNotice("saved");
          }}
        />
      )}
      {clinics === null ? (
        <LoadError
          title="No se pudieron cargar las clínicas"
          pendingLabel="Cargando clínicas…"
        >
          Vuelve a intentarlo para consultar tus clínicas.
        </LoadError>
      ) : hasClinics ? (
        <ClinicRows
          clinics={clinics}
          onEdit={(clinic) => {
            setNotice(null);
            update(() => clinic);
          }}
        />
      ) : (
        <EmptyState
          icon={<ClinicIcon />}
          title="Aún no hay clínicas"
          explanation="Las clínicas guardadas aparecerán aquí."
        />
      )}
    </section>
  );
}

function ClinicRows({
  clinics,
  onEdit,
}: {
  clinics: Clinic[];
  onEdit: (clinic: Clinic) => void;
}) {
  return (
    <ul className="space-y-3">
      {clinics.map((clinic) => (
        <li key={clinic.id}>
          <Surface
            variant={clinic.active ? "white" : "tonal"}
            className="sm:p-5!"
          >
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2 sm:items-center sm:gap-x-4">
              <span className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <ClinicIcon />
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h3 className="min-w-0 font-headline text-lg font-semibold wrap-anywhere">
                    {clinic.name}
                  </h3>
                  <Badge variant={clinic.active ? "active" : "inactive"} dot>
                    {clinic.active ? "Activa" : "Inactiva"}
                  </Badge>
                </div>
                <p className="font-label text-label text-on-surface-variant">
                  Porcentaje por defecto{" "}
                  <strong className="ml-1 whitespace-nowrap text-on-surface">
                    {percentageFormat.format(
                      clinic.percentageBasisPoints / 100,
                    )}{" "}
                    %
                  </strong>
                </p>
              </div>
              <Button
                variant="tertiary"
                size="sm"
                aria-label={`Editar ${clinic.name}`}
                aria-haspopup="dialog"
                onClick={() => onEdit(clinic)}
                startIcon={
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m14 6 4 4M4 20l4-.8L20 7a2.8 2.8 0 0 0-4-4L4.8 15 4 20Z" />
                  </svg>
                }
              >
                Editar
              </Button>
            </div>
          </Surface>
        </li>
      ))}
    </ul>
  );
}
