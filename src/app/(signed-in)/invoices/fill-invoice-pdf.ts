import {
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRef,
  PDFStream,
  PDFString,
  StandardFonts,
  defaultTextFieldAppearanceProvider,
} from "pdf-lib";
import { inspectTemplatePdf } from "@/lib/templates/pdf-inspection";
import { type PdfValidation } from "@/lib/templates/pdf-contract";
import { invoiceFields, type InvoiceInputs } from "./invoice-contracts";

function inheritedDefaultAppearance(field: PDFDict, form: PDFDict) {
  const visited = new Set<PDFDict>();
  let current: PDFDict | undefined = field;
  while (current && !visited.has(current)) {
    visited.add(current);
    const appearance = current.lookup(PDFName.of("DA"));
    if (appearance instanceof PDFString || appearance instanceof PDFHexString)
      return appearance.decodeText();
    current = current.lookupMaybe(PDFName.of("Parent"), PDFDict);
  }
  const appearance = form.lookup(PDFName.of("DA"));
  return appearance instanceof PDFString || appearance instanceof PDFHexString
    ? appearance.decodeText()
    : "";
}

export type InvoicePdfResult =
  | { ok: true; bytes: Uint8Array; fontSubstitutions: string[] }
  | {
      ok: false;
      error:
        | Exclude<PdfValidation, { valid: true }>
        | { reason: "generation-failed" };
    };

// Stateless: the caller must associate the result with its current input/template snapshot.
export async function fillInvoicePdf(
  template: Uint8Array,
  inputs: InvoiceInputs,
): Promise<InvoicePdfResult> {
  // Copy before awaiting so subsequent caller edits cannot alter this operation.
  const bytes = template.slice();
  const values = invoiceFields({ ...inputs });
  const validation = await inspectTemplatePdf(bytes);
  if (!validation.valid) return { ok: false, error: validation };

  try {
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const form = pdf.getForm();
    const widgets = pdf.getPages().map((page) => ({
      page,
      refs: (page.node.Annots()?.asArray() ?? []).filter((ref) => {
        const annotation = pdf.context.lookup(ref);
        return (
          ref instanceof PDFRef &&
          annotation instanceof PDFDict &&
          annotation.get(PDFName.of("Subtype")) === PDFName.of("Widget")
        );
      }),
    }));
    const font = form.getDefaultFont();
    const fontSubstitutions = new Set<string>();
    for (const [name, value] of Object.entries(values)) {
      const field = form.getTextField(name);
      const fieldWidgets = field.acroField.getWidgets();
      // pdf-lib's getters/provider only read local /DA entries. Materialize the
      // inherited value per widget before resolving fonts or generating styles.
      const inherited = inheritedDefaultAppearance(
        field.acroField.dict,
        form.acroForm.dict,
      );
      for (const widget of fieldWidgets)
        if (widget.getDefaultAppearance() === undefined)
          widget.setDefaultAppearance(inherited);
      const fonts = fieldWidgets.map((widget) => {
        const appearance = pdf.context.lookup(widget.getNormalAppearance());
        const resources =
          appearance instanceof PDFStream
            ? appearance.dict.lookupMaybe(PDFName.of("Resources"), PDFDict)
            : undefined;
        const fontResources = resources?.lookupMaybe(
          PDFName.of("Font"),
          PDFDict,
        );
        const da =
          widget.getDefaultAppearance() ??
          field.acroField.getDefaultAppearance() ??
          "";
        const alias = [...da.matchAll(/\/([^\s]+)\s+[\d.]+\s+Tf/g)].at(-1)?.[1];
        const defaults = form.acroForm.dict.lookupMaybe(
          PDFName.of("DR"),
          PDFDict,
        );
        const defaultFonts = defaults?.lookupMaybe(PDFName.of("Font"), PDFDict);
        const existingFont = alias
          ? (fontResources?.lookupMaybe(PDFName.of(alias), PDFDict) ??
            defaultFonts?.lookupMaybe(PDFName.of(alias), PDFDict))
          : undefined;
        const baseFont = existingFont
          ?.lookupMaybe(PDFName.of("BaseFont"), PDFName)
          ?.decodeText();
        const reusable = Object.values(StandardFonts).includes(
          baseFont as StandardFonts,
        )
          ? pdf.embedStandardFont(baseFont as StandardFonts)
          : undefined;
        if (
          reusable &&
          Array.from(value).every((character) =>
            reusable.getCharacterSet().includes(character.codePointAt(0)!),
          )
        )
          return reusable;
        // A PDF alone may omit the font program or the glyphs needed for new text.
        // The approved fallback applies only to these five generated field values.
        fontSubstitutions.add(name);
        return font;
      });
      field.setText(value);
      let index = 0;
      field.updateAppearances(font, (text, widget) =>
        defaultTextFieldAppearanceProvider(text, widget, fonts[index++]),
      );
      // Each widget may use a different standard font. Register the font used by
      // its provider; pdf-lib otherwise registers only the common argument font.
      for (const [index, widget] of fieldWidgets.entries()) {
        const appearance = pdf.context.lookup(
          widget.getNormalAppearance(),
          PDFStream,
        );
        const resources = appearance.dict.lookup(
          PDFName.of("Resources"),
          PDFDict,
        );
        const fontResources = resources.lookup(PDFName.of("Font"), PDFDict);
        fontResources.set(PDFName.of(fonts[index].name), fonts[index].ref);
      }
    }
    // Preserve existing appearances of every other field while making all fields static.
    form.flatten({ updateFieldAppearances: false });
    // pdf-lib 1.17.1 removes appearance refs rather than widget refs for /Kids.
    for (const { page, refs } of widgets)
      for (const ref of refs)
        if (ref instanceof PDFRef) page.node.removeAnnot(ref);
    pdf.catalog.delete(PDFName.of("AcroForm"));
    return {
      ok: true,
      bytes: await pdf.save({ updateFieldAppearances: false }),
      fontSubstitutions: [...fontSubstitutions],
    };
  } catch {
    return { ok: false, error: { reason: "generation-failed" } };
  }
}
