import { formatEuroCents, recordCount } from "@/lib/format/amounts";

export type MonthlyTotals = {
  priceCents: bigint | `${bigint}`;
  grossCents: bigint | `${bigint}`;
  netCents: bigint | `${bigint}`;
  rowCount: number;
};

export function monthlyMeasures(totals: MonthlyTotals) {
  const adjustments = BigInt(totals.netCents) - BigInt(totals.grossCents);
  return [
    { label: "Facturación total", amount: totals.priceCents },
    { label: "Ganancia bruta", amount: totals.grossCents },
    { label: "Ajuste IRPF (15%)", amount: adjustments },
    { label: "Ganancia tras IRPF", amount: totals.netCents, highlighted: true },
  ]
    .map(({ label, amount, highlighted }) => ({
      label,
      value: formatEuroCents(`${amount}`),
      negative: BigInt(amount) < BigInt(0),
      highlighted: highlighted ?? false,
    }))
    .concat({
      label: "Registros",
      value: recordCount.format(totals.rowCount),
      negative: false,
      highlighted: false,
    });
}
