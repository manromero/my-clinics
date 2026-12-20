import { destinations } from "@/lib/navigation";
import { EmptyState } from "@/lib/components/empty-state/empty-state";
import { MonthlyTotalCards } from "@/lib/components/monthly-total-cards/monthly-total-cards";
import type { MonthlyActivity } from "@/lib/monthly-scope/monthly-activity";
import { SummaryBreakdown } from "./summary-breakdown";
import { SummaryComparison } from "./summary-comparison";

export function SummaryResults({ data }: { data: MonthlyActivity }) {
  const { clinics, scope, totals } = data;

  return (
    <>
      <MonthlyTotalCards totals={totals} headingId="summary-totals" />
      {clinics.length > 0 ? (
        <SummaryComparison clinics={clinics} scope={scope} totals={totals} />
      ) : (
        <EmptyState
          title="No hay actividad en este periodo"
          explanation="Selecciona otra clínica o cambia el periodo."
          action={{ label: "Ir a Clínicas", href: destinations.clinics.href }}
        />
      )}
      <SummaryBreakdown clinics={clinics} scope={scope} totals={totals} />
    </>
  );
}
