import { Surface } from "@/lib/components/surface/surface";
import {
  monthlyMeasures,
  type MonthlyTotals,
} from "@/lib/monthly-measures/monthly-measures";

export function MonthlyTotalCards({
  totals,
  headingId,
}: {
  totals: MonthlyTotals;
  headingId: string;
}) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="sr-only">
        Totales del periodo
      </h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5 [&>*:last-child]:max-lg:col-span-2">
        {monthlyMeasures(totals).map(
          ({ label, value, negative, highlighted }) => (
            <Surface
              key={label}
              variant={highlighted ? "highlighted" : "white"}
              className="p-4 sm:p-5"
            >
              <dl className="space-y-2">
                <dt
                  className={`font-label text-caption font-semibold tracking-wide uppercase ${highlighted ? "text-on-primary" : "text-on-surface-variant"}`}
                >
                  {label}
                </dt>
                <dd
                  className={`font-headline text-lg font-semibold tabular-nums sm:text-title ${negative && !highlighted ? "text-error" : ""}`}
                >
                  {value}
                </dd>
              </dl>
            </Surface>
          ),
        )}
      </div>
    </section>
  );
}
