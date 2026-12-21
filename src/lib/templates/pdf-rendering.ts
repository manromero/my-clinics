import {
  PDFDict,
  type PDFDocument,
  PDFName,
  type PDFPage,
  PDFRef,
} from "pdf-lib";
import { setFieldText } from "./pdf-appearance";
import {
  requiredTemplateFields,
  type PdfRejection,
  type TemplateValues,
} from "./pdf-contract";
import { openTemplatePdf } from "./pdf-inspection";

type RenderResult =
  | { ok: true; bytes: Uint8Array; fontSubstitutions: string[] }
  | { ok: false; error: PdfRejection | { reason: "generation-failed" } };

export async function renderTemplatePdf(
  template: Uint8Array,
  values: TemplateValues,
): Promise<RenderResult> {
  const snapshot = { ...values };
  const result = await openTemplatePdf(template);
  if (!result.valid) return { ok: false, error: result };

  try {
    const { pdf } = result;
    const fontSubstitutions: string[] = [];
    for (const name of requiredTemplateFields) {
      const field = pdf.getForm().getTextField(name);
      const { substituted } = setFieldText(field, snapshot[name]);
      if (substituted) fontSubstitutions.push(name);
    }
    flattenTemplate(pdf);
    const bytes = await pdf.save({ updateFieldAppearances: false });
    return { ok: true, bytes, fontSubstitutions };
  } catch {
    return { ok: false, error: { reason: "generation-failed" } };
  }
}

function flattenTemplate(pdf: PDFDocument) {
  // pdf-lib 1.17.1 removes appearance refs instead of widget refs for /Kids.
  // Remember only widgets so links and other annotations survive flattening.
  const widgets: { page: PDFPage; ref: PDFRef }[] = [];
  for (const page of pdf.getPages()) {
    for (const ref of page.node.Annots()?.asArray() ?? []) {
      const annotation = pdf.context.lookup(ref);
      if (
        ref instanceof PDFRef &&
        annotation instanceof PDFDict &&
        annotation.get(PDFName.of("Subtype")) === PDFName.of("Widget")
      )
        widgets.push({ page, ref });
    }
  }
  pdf.getForm().flatten({ updateFieldAppearances: false });
  for (const { page, ref } of widgets) page.node.removeAnnot(ref);
  pdf.catalog.delete(PDFName.of("AcroForm"));
}
