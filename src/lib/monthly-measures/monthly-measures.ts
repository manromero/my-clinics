import { formatEuroCents, recordCount } from "@/lib/format/amounts";

export type MonthlyTotals = {
  priceCents: bigint;
  grossCents: bigint;
  netCents: bigint;
  rowCount: number;
};

export function monthlyMeasures(totals: MonthlyTotals) {
  const adjustments = totals.netCents - totals.grossCents;
  return [
    { label: "Facturación total", amount: totals.priceCents },
    { label: "Ganancia bruta", amount: totals.grossCents },
    { label: "Ajuste IRPF (15%)", amount: adjustments },
    { label: "Ganancia tras IRPF", amount: totals.netCents, highlighted: true },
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
