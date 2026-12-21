import { dayFirst, madridDate, parseDayFirst } from "@/lib/calendar";
import { parseMoney, roundedRate } from "@/lib/money";
import type { TemplateValues } from "@/lib/templates/pdf-contract";

const invoiceIrpfBasisPoints = 1500;

export type InvoiceInputs = { number: string; date: string; gross: string };
export type InvoiceClinic = {
  id: string;
  name: string;
  active: boolean;
  templateName: string | null;
  templateId?: string;
  revision?: string;
};
export type InvoiceClinicState =
  | { status: "loading" }
  | { status: "failure" }
  | { status: "ready"; clinics: InvoiceClinic[] };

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

export function formatInvoiceCents(cents: bigint) {
  const integer = (cents / BigInt(100))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${integer},${(cents % BigInt(100)).toString().padStart(2, "0")} €`;
}

// These are the only five fillable fields. Invalid inputs never reach PDF output.
export function invoiceFields(inputs: InvoiceInputs): TemplateValues {
  const cents = parseMoney(inputs.gross, {
    allowNegative: false,
    min: "0.01",
  });
  let gross = "",
    withholding = "",
    net = "";
  if (cents !== null) {
    const retained = roundedRate(cents, invoiceIrpfBasisPoints);
    gross = formatInvoiceCents(cents);
    withholding = formatInvoiceCents(retained);
    net = formatInvoiceCents(cents - retained);
  }
  return {
    invoice_number: validInvoiceNumber(inputs.number) ? inputs.number : "",
    issue_date: validIssueDate(inputs.date) ? inputs.date : "",
    gross_amount: gross,
    withholding_amount: withholding,
    net_amount: net,
  };
}
