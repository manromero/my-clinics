export function barWidth(netCents: bigint, totalNetCents: bigint) {
  if (netCents <= BigInt(0) || totalNetCents <= BigInt(0)) return 0;
  if (netCents >= totalNetCents) return 100;

  // Scale before converting to a number so large saved amounts stay finite.
  return Number((netCents * BigInt(1_000_000)) / totalNetCents) / 10_000;
}
