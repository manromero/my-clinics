import { EncryptedPDFError, PDFDocument, PDFTextField } from "pdf-lib";
import {
  requiredTemplateFields,
  checkTemplateSize,
  type PdfRejection,
} from "./pdf-contract.ts";

export type LocalPdfValidation = { valid: true } | PdfRejection;

// The browser and the server worker both return only the inspection verdict.
export async function inspectTemplatePdf(
  bytes: Uint8Array,
): Promise<LocalPdfValidation> {
  const result = await openTemplatePdf(bytes);
  return result.valid ? { valid: true } : result;
}

export async function openTemplatePdf(
  bytes: Uint8Array,
): Promise<{ valid: true; pdf: PDFDocument } | PdfRejection> {
  const rejection = checkTemplateSize(bytes);
  if (rejection) return rejection;
  try {
    // Keep an independent document even when the caller supplied a Buffer view.
    const pdf = await PDFDocument.load(new Uint8Array(bytes), {
      ignoreEncryption: false,
    });
    if (pdf.isEncrypted) return { valid: false, reason: "encrypted" };
    if (!pdf.getPageCount()) return { valid: false, reason: "unreadable" };
    const form = pdf.getForm();
    const missing: string[] = [];
    const wrong: string[] = [];
    for (const name of requiredTemplateFields) {
      const field = form.getFieldMaybe(name);
      if (!field) missing.push(name);
      else if (!(field instanceof PDFTextField)) wrong.push(name);
    }
    if (missing.length)
      return { valid: false, reason: "missing-fields", fields: missing };
    if (wrong.length)
      return { valid: false, reason: "wrong-field-type", fields: wrong };
    return { valid: true, pdf };
  } catch (error) {
    // pdf-lib 1.17.1's transpiled Error subclass loses its prototype.
    return {
      valid: false,
      reason:
        error instanceof Error &&
        error.message === new EncryptedPDFError().message
          ? "encrypted"
          : "unreadable",
    };
  }
}
