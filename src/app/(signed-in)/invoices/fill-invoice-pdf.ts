import { renderTemplatePdf } from "@/lib/templates/pdf-rendering";
import { invoiceFields, type InvoiceInputs } from "./invoice-contracts";

export function fillInvoicePdf(template: Uint8Array, inputs: InvoiceInputs) {
  return renderTemplatePdf(template, invoiceFields(inputs));
}
