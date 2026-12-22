import type { ActivityRow } from "@/lib/activity/activity";
import { IconButton } from "@/lib/components/icon-button/icon-button";
export type ActivityRowAction = (
  kind: "edit" | "delete",
  row: ActivityRow,
  trigger: HTMLButtonElement,
) => void;

export function ActivityRowActions({
  row,
  label,
  onAction,
}: {
  row: ActivityRow;
  label: string;
  onAction: ActivityRowAction;
}) {
  return (
    <div className="flex shrink-0 justify-end" data-activity-id={row.id}>
      <IconButton
        onClick={(event) => onAction("edit", row, event.currentTarget)}
        size="sm"
        label={`Editar actividad de ${label}`}
        icon={
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m14 5 5 5M4 20l5-1 11-11a1.4 1.4 0 0 0 0-2l-2-2a1.4 1.4 0 0 0-2 0L5 15l-1 5Z" />
          </svg>
        }
      />
      <IconButton
        onClick={(event) => onAction("delete", row, event.currentTarget)}
        size="sm"
        className="text-error"
        label={`Eliminar actividad de ${label}`}
        icon={
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 7h16M10 7V4h4v3m4 0-1 13H7L6 7m4 4v5m4-5v5" />
          </svg>
        }
      />
    </div>
  );
}
