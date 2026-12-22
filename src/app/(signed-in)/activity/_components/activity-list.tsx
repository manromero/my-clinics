import { memo } from "react";
import { Badge } from "@/lib/components/badge/badge";
import {
  ActivityRowActions,
  type ActivityRowAction,
} from "./activity-row-actions";
import type { MonthlyClinic } from "@/lib/clinics/clinic";
import { formatEuroCents } from "@/lib/format/amounts";
import {
  earningsLabels,
  irpfAdjustmentCents,
} from "@/lib/monthly-measures/monthly-measures";
import {
  formatActivityDate,
  formatActivityRate,
} from "../_lib/activity-format";
import type { ActivityRow, ActivityViewData } from "@/lib/activity/activity";

const columns = [
  { key: "date", label: "Fecha", alignment: "text-left" },
  { key: "clinic", label: "Clínica", alignment: "text-left" },
  { key: "concept", label: "Concepto", alignment: "text-left" },
  { key: "price", label: "Importe", alignment: "text-right" },
  { key: "calculation", label: "Cálculo", alignment: "text-left" },
  { key: "gross", label: earningsLabels.gross, alignment: "text-right" },
  {
    key: "adjustment",
    label: earningsLabels.adjustment,
    alignment: "text-right",
  },
  { key: "net", label: earningsLabels.net, alignment: "text-right" },
  { key: "actions", label: "Acciones", alignment: "text-right" },
] as const;

const cardAmounts = columns.filter(
  ({ key }) => key === "price" || key === "gross" || key === "net",
);

function amount(cents: bigint) {
  return (
    <span
      className={`whitespace-nowrap tabular-nums ${cents < BigInt(0) ? "font-semibold text-on-error-container" : ""}`}
    >
      {formatEuroCents(cents)}
    </span>
  );
}

function activityRowDisplay(
  row: ActivityRow,
  clinic: MonthlyClinic | undefined,
  onAction?: ActivityRowAction,
) {
  const date = formatActivityDate(row.date);
  const clinicName = clinic?.name ?? row.clinicId;
  const negative = row.priceCents < BigInt(0) || row.grossCents < BigInt(0);
  const rate =
    row.calculationMode === "percentage"
      ? formatActivityRate(row.appliedPercentageBasisPoints)
      : null;
  const mode =
    row.calculationMode === "percentage" ? "Porcentaje" : "Importe directo";
  return {
    negative,
    mode,
    rate,
    price: amount(row.priceCents),
    gross: amount(row.grossCents),
    net: <strong>{amount(row.netCents)}</strong>,
    adjustment: amount(irpfAdjustmentCents(row)),
    calculation: (
      <div>
        <span>{mode}</span>
        {rate && (
          <div className="text-caption whitespace-nowrap text-on-surface-variant">
            {rate} aplicado
          </div>
        )}
      </div>
    ),
    date: (
      <time className="whitespace-nowrap tabular-nums" dateTime={row.date}>
        {date}
      </time>
    ),
    clinic: (
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium">{clinicName}</span>
        {clinic?.active === false && <Badge variant="inactive">Inactiva</Badge>}
      </div>
    ),
    concept: (
      <div className="space-y-2">
        <p className={row.description ? undefined : "text-on-surface-variant"}>
          {row.description || "Sin concepto"}
        </p>
        {negative && <Badge variant="negative">Importe negativo</Badge>}
      </div>
    ),
    actions: onAction && (
      <ActivityRowActions
        row={row}
        onAction={onAction}
        label={`${clinicName}, ${date}${row.description ? `, ${row.description}` : ""}`}
      />
    ),
  };
}

export const ActivityList = memo(function ActivityList({
  rows,
  clinicOptions,
  onAction,
}: Pick<ActivityViewData, "rows" | "clinicOptions"> & {
  onAction?: ActivityRowAction;
}) {
  const clinicsById = new Map(
    clinicOptions.map((clinic) => [clinic.id, clinic]),
  );
  const entries = rows.map((row) => ({
    id: row.id,
    ...activityRowDisplay(row, clinicsById.get(row.clinicId), onAction),
  }));
  const visibleColumns = columns.filter(
    ({ key }) => onAction || key !== "actions",
  );

  return (
    <>
      <div className="hidden rounded-xl bg-surface-container-low xl:block">
        <table aria-labelledby="activity-list" className="w-full text-label">
          <thead className="font-label text-caption font-semibold tracking-wide text-on-surface-variant uppercase">
            <tr>
              {visibleColumns.map(({ key, label, alignment }) => (
                <th key={key} scope="col" className={`px-3 py-4 ${alignment}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                key={entry.id}
                className={
                  entry.negative
                    ? "bg-error-container/30"
                    : "bg-surface-container-lowest even:bg-surface/70"
                }
              >
                {visibleColumns.map(({ key, alignment }) => (
                  <td
                    key={key}
                    className={`px-3 py-3 align-middle ${alignment}`}
                  >
                    {entry[key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-labelledby="activity-list" className="space-y-3 xl:hidden">
        {entries.map((entry) => {
          const {
            id,
            negative,
            date,
            clinic,
            concept,
            mode,
            rate,
            adjustment,
            actions,
          } = entry;
          return (
            <li
              key={id}
              className={`space-y-3 rounded-xl p-4 text-label ${negative ? "bg-error-container/30" : "bg-surface-container-low"}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                {clinic}
                <span className="text-on-surface-variant">{date}</span>
              </div>
              <div className="font-semibold">{concept}</div>
              <dl className="grid grid-cols-3 gap-2">
                {cardAmounts.map(({ key, label }) => (
                  <div
                    key={key}
                    className="flex min-w-0 flex-col justify-between gap-1"
                  >
                    <dt className="font-label text-caption text-on-surface-variant">
                      {label}
                    </dt>
                    <dd>{entry[key]}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-start justify-between gap-2">
                <details className="min-w-0">
                  <summary className="min-h-11 cursor-pointer content-center rounded-sm font-label font-medium text-primary">
                    Detalles del cálculo
                  </summary>
                  <dl className="mt-2 space-y-2 pb-1">
                    <div>
                      <dt className="text-caption text-on-surface-variant">
                        Modo de cálculo
                      </dt>
                      <dd>{mode}</dd>
                    </div>
                    {rate && (
                      <div>
                        <dt className="text-caption text-on-surface-variant">
                          Porcentaje aplicado
                        </dt>
                        <dd>{rate}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-caption text-on-surface-variant">
                        {earningsLabels.adjustment}
                      </dt>
                      <dd>{adjustment}</dd>
                    </div>
                  </dl>
                </details>
                {actions}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
});
