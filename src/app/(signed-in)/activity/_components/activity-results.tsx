import type { ReactNode, Ref } from "react";
import { EmptyState } from "@/lib/components/empty-state/empty-state";
import { Surface } from "@/lib/components/surface/surface";
import { MonthlyTotalCards } from "@/lib/components/monthly-total-cards/monthly-total-cards";
import type { ActivityViewData } from "@/lib/activity/activity";
import { ActivityList } from "./activity-list";
import type { ActivityRowAction } from "./activity-row-actions";

export function ActivityResults({
  data: { scope, clinicOptions, rows, totals },
  listHeading,
  toolbar,
  notice,
  pagination,
  onAction,
}: {
  data: ActivityViewData;
  listHeading?: Ref<HTMLHeadingElement>;
  toolbar?: ReactNode;
  notice?: ReactNode;
  pagination?: ReactNode;
  onAction?: ActivityRowAction;
}) {
  return (
    <>
      <MonthlyTotalCards totals={totals} headingId="activity-totals" />

      <Surface
        as="section"
        aria-labelledby="activity-list"
        className="sm:p-6 xl:p-0"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 xl:px-6 xl:pt-6">
          <h2
            id="activity-list"
            ref={listHeading}
            tabIndex={-1}
            className="font-headline text-title"
          >
            Registros de actividad
          </h2>
          {toolbar}
        </div>
        {notice}
        {rows.length > 0 ? (
          <ActivityList
            rows={rows}
            clinicOptions={clinicOptions}
            onAction={onAction}
          />
        ) : (
          <EmptyState
            className="xl:mx-6 xl:mb-6"
            headingLevel={3}
            title={
              scope.clinicId
                ? "No hay registros para esta clínica"
                : "No hay registros este mes"
            }
            explanation={
              scope.clinicId
                ? "Selecciona otra clínica o cambia el periodo."
                : "Selecciona otro periodo para consultar el historial."
            }
          />
        )}
        {pagination}
      </Surface>
    </>
  );
}
