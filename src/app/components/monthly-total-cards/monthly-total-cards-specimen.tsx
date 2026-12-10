import { MonthlyTotalCards } from "@/lib/components/monthly-total-cards/monthly-total-cards";
import type { MonthlyTotals } from "@/lib/monthly-measures/monthly-measures";

const examples = [
  {
    id: "ordinary",
    title: "Ganancias con ajuste negativo",
    description:
      "100 € brutos y 85 € netos muestran un ajuste de −15 € en rojo.",
    totals: {
      priceCents: "20000",
      grossCents: "10000",
      netCents: "8500",
      rowCount: 2,
    },
  },
  {
    id: "inverse",
    title: "Pérdidas y ajuste inverso",
    description:
      "−100 € brutos y −85 € netos conservan el ajuste positivo de 15 €.",
    totals: {
      priceCents: "-20000",
      grossCents: "-10000",
      netCents: "-8500",
      rowCount: 1,
    },
  },
  {
    id: "empty",
    title: "Periodo sin actividad",
    description:
      "Las cinco medidas permanecen visibles con importes y recuento a cero.",
    totals: {
      priceCents: "0",
      grossCents: "0",
      netCents: "0",
      rowCount: 0,
    },
  },
] satisfies readonly {
  id: string;
  title: string;
  description: string;
  totals: MonthlyTotals;
}[];

export function MonthlyTotalCardsSpecimen() {
  return (
    <div className="space-y-8">
      {examples.map(({ id, title, description, totals }) => (
        <div
          key={id}
          className="space-y-4 rounded-2xl bg-surface-container-low p-3 sm:p-5"
        >
          <h4 className="font-headline text-title">{title}</h4>
          <p className="text-sm leading-6 text-on-surface-variant">
            {description}
          </p>
          <MonthlyTotalCards
            totals={totals}
            headingId={`monthly-total-cards-${id}`}
          />
        </div>
      ))}
      <p className="text-sm leading-6 text-on-surface-variant">
        API: totals recibe priceCents, grossCents y netCents en céntimos (bigint
        o texto entero), y rowCount como número. headingId identifica el
        encabezado de cada grupo y debe ser único en la página.
      </p>
    </div>
  );
}
