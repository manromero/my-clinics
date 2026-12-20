import { useContext, useState } from "react";
import type { Clinic } from "@/lib/clinics/clinic";
import { ConfirmDialog } from "@/lib/components/confirm-dialog/confirm-dialog";
import { ConcealSignedInContent } from "../../_components/signed-in-history-guard";
import type { ClinicDeleteResult } from "../delete-clinic";

export function ClinicDeleteDialog({
  clinic,
  remove,
  onReturn,
  onDeleted,
}: {
  clinic: Clinic;
  remove: (clinic: Clinic) => Promise<ClinicDeleteResult>;
  onReturn: (outcome: "cancelled" | "linked-activity" | "missing") => void;
  onDeleted: () => void;
}) {
  const conceal = useContext(ConcealSignedInContent);
  const [error, setError] = useState<string>();
  async function handleDelete() {
    setError(undefined);
    const response = await remove(clinic).catch(() => "failed" as const);
    switch (response) {
      case "deleted":
        onDeleted();
        break;
      case "missing":
      case "linked-activity":
        onReturn(response);
        break;
      case "session-changed":
        conceal();
        window.location.reload();
        break;
      case "failed":
        setError("Vuelve a pulsar Eliminar clínica para reintentar.");
        break;
    }
  }
  return (
    <ConfirmDialog
      open
      title="Eliminar clínica"
      description="Esta acción es permanente. Si la clínica tiene actividad registrada, puedes desactivarla para conservar su historial."
      destructive
      confirmLabel="Eliminar clínica"
      pendingLabel="Eliminando…"
      error={error}
      onOpenChange={() => onReturn("cancelled")}
      onConfirm={handleDelete}
    >
      <p className="text-sm leading-6 text-on-surface-variant">
        Clínica que se eliminará
        <strong className="block text-on-surface">{clinic.name}</strong>
      </p>
    </ConfirmDialog>
  );
}
