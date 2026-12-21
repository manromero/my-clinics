import { renderTemplatePdf } from "@/lib/templates/pdf-rendering";
import type { InvoiceFields } from "./invoice";

export function fillInvoicePdf(template: Uint8Array, fields: InvoiceFields) {
  return renderTemplatePdf(template, {
    invoice_number: fields.number,
    issue_date: fields.date,
    gross_amount: fields.gross,
    withholding_amount: fields.withholding,
    net_amount: fields.net,
  });
}
