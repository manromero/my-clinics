import { formatEuroCents, recordCount } from "@/lib/format/amounts";

export type MonthlyTotals = {
  priceCents: bigint;
  grossCents: bigint;
  netCents: bigint;
  rowCount: number;
};

export const earningsLabels = {
  gross: "Ganancia bruta",
  adjustment: "Ajuste IRPF (15%)",
  net: "Ganancia tras IRPF",
} as const;

export function irpfAdjustmentCents(
  amounts: Pick<MonthlyTotals, "grossCents" | "netCents">,
) {
  return amounts.netCents - amounts.grossCents;
}

export function monthlyMeasures(totals: MonthlyTotals) {
  return [
    { label: "Facturación total", amount: totals.priceCents },
    { label: earningsLabels.gross, amount: totals.grossCents },
    { label: earningsLabels.adjustment, amount: irpfAdjustmentCents(totals) },
    { label: earningsLabels.net, amount: totals.netCents, highlighted: true },
  ]
    .map(({ label, amount, highlighted }) => ({
      label,
      value: formatEuroCents(amount),
      negative: amount < BigInt(0),
      highlighted: highlighted ?? false,
    }))
    .concat({
      label: "Registros",
      value: recordCount.format(totals.rowCount),
      negative: false,
      highlighted: false,
    });
}
