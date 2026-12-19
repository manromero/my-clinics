import { centsDecimal } from "@/lib/money";

const euros = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

export const recordCount = new Intl.NumberFormat("es-ES");

export function formatEuroCents(cents: bigint) {
  return euros.format(centsDecimal(cents));
}
