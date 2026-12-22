const percentage = new Intl.NumberFormat("es-ES", {
  style: "percent",
  maximumFractionDigits: 2,
});

export function formatActivityRate(basisPoints: number) {
  return percentage.format(basisPoints / 10_000);
}

export { dayFirst as formatActivityDate } from "@/lib/calendar";
