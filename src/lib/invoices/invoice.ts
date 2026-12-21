import { dayFirst, madridDate, parseDayFirst } from "@/lib/calendar";
import { parseMoney, roundedRate } from "@/lib/money";

const invoiceIrpfBasisPoints = 1500;

export type InvoiceInputs = Readonly<{
  number: string;
  date: string;
  gross: string;
}>;

export function validInvoiceNumber(value: string) {
  return /^\d{1,4}$/.test(value) && /[1-9]/.test(value);
}

export function invoiceFilename(number: string, clinicName: string) {
  return `${number.padStart(4, "0")} ${clinicName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/g, "_")}.pdf`;
}

export function validIssueDate(value: string) {
  return parseDayFirst(value) !== null;
}

export function madridToday(now = new Date()) {
  return dayFirst(madridDate(now));
}

function formatInvoiceCents(cents: bigint) {
  const integer = (cents / BigInt(100))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${integer},${(cents % BigInt(100)).toString().padStart(2, "0")} €`;
}

export function invoiceAmounts(gross: bigint) {
  const withholding = roundedRate(gross, invoiceIrpfBasisPoints);
  return { gross, withholding, net: gross - withholding };
}

// Keep valid fields visible even while the rest of the draft is incomplete.
export function invoiceFields(inputs: InvoiceInputs) {
  const cents = parseMoney(inputs.gross, {
    allowNegative: false,
    min: "0.01",
  });
  const amounts = cents === null ? null : invoiceAmounts(cents);
  return {
    number: validInvoiceNumber(inputs.number) ? inputs.number : "",
    date: validIssueDate(inputs.date) ? inputs.date : "",
    gross: amounts ? formatInvoiceCents(amounts.gross) : "",
    withholding: amounts ? formatInvoiceCents(amounts.withholding) : "",
    net: amounts ? formatInvoiceCents(amounts.net) : "",
  } as const;
}

export type InvoiceFields = ReturnType<typeof invoiceFields>;
