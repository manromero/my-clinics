import { hundredths, parseDecimal, type DecimalRestrictions } from "./decimal";

export function parseMoney(raw: string, limits?: DecimalRestrictions) {
  const result = parseDecimal(raw, limits);
  return result.status === "valid" ? hundredths(result.decimal) : null;
}

export function centsDecimal(cents: bigint): `${number}` {
  const digits = cents.toString().replace(/^-/, "").padStart(3, "0");
  const sign = cents < BigInt(0) ? "-" : "";
  // The split always leaves an integer part and exactly two fractional digits.
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}` as `${number}`;
}

function checkedRate(basisPoints: number) {
  if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000)
    throw new RangeError("Invalid basis points");
  return basisPoints;
}

export function percentageBasisPoints(decimal: unknown) {
  return checkedRate(Number(hundredths(decimal)));
}

// The Supabase SDK accepts a numeric percentage here. Only convert on output.
export function percentageForWrite(basisPoints: number) {
  return checkedRate(basisPoints) / 100;
}

export function roundedRate(cents: bigint, basisPoints: number) {
  const product = cents * BigInt(checkedRate(basisPoints));
  // BigInt truncates toward zero. Move ties away from zero before dividing.
  const half = BigInt(product < BigInt(0) ? -5000 : 5000);
  return (product + half) / BigInt(10_000);
}
