import {
  PDFDict,
  type PDFDocument,
  type PDFFont,
  PDFHexString,
  PDFName,
  PDFStream,
  PDFString,
  type PDFTextField,
  type PDFWidgetAnnotation,
  StandardFonts,
  defaultTextFieldAppearanceProvider,
} from "pdf-lib";

export function setFieldText(field: PDFTextField, value: string) {
  const pdf = field.doc;
  const form = pdf.getForm();
  const fallback = form.getDefaultFont();
  const inherited = inheritedDefaultAppearance(
    field.acroField.dict,
    form.acroForm.dict,
  );
  const appearances: { widget: PDFWidgetAnnotation; font: PDFFont }[] = [];

  field.setText(value);
  field.updateAppearances(fallback, (text, widget) => {
    // pdf-lib's appearance provider reads only local /DA entries.
    if (widget.getDefaultAppearance() === undefined)
      widget.setDefaultAppearance(inherited);
    const font = reusableFont(pdf, widget, value) ?? fallback;
    appearances.push({ widget, font });
    return defaultTextFieldAppearanceProvider(text, widget, font);
  });

  // pdf-lib registers only the common argument font. Each widget also needs
  // the font actually selected for its new appearance stream.
  for (const { widget, font } of appearances) {
    const stream = pdf.context.lookup(widget.getNormalAppearance(), PDFStream);
    const resources = stream.dict.lookup(PDFName.of("Resources"), PDFDict);
    resources
      .lookup(PDFName.of("Font"), PDFDict)
      .set(PDFName.of(font.name), font.ref);
  }
  return { substituted: appearances.some(({ font }) => font === fallback) };
}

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

function reusableFont(
  pdf: PDFDocument,
  widget: PDFWidgetAnnotation,
  value: string,
) {
  const da = widget.getDefaultAppearance() ?? "";
  const alias = [...da.matchAll(/\/([^\s]+)\s+[\d.]+\s+Tf/g)].at(-1)?.[1];
  if (!alias) return;

  const appearance = pdf.context.lookup(widget.getNormalAppearance());
  const resources =
    appearance instanceof PDFStream
      ? appearance.dict.lookupMaybe(PDFName.of("Resources"), PDFDict)
      : undefined;
  const defaults = pdf
    .getForm()
    .acroForm.dict.lookupMaybe(PDFName.of("DR"), PDFDict);
  const existing = lookupFont(resources, alias) ?? lookupFont(defaults, alias);
  const baseFont = existing
    ?.lookupMaybe(PDFName.of("BaseFont"), PDFName)
    ?.decodeText();
  const name = Object.values(StandardFonts).find((font) => font === baseFont);
  if (!name) return;

  // A template may omit the font program or lack glyphs for the new value.
  const font = pdf.embedStandardFont(name);
  const supported = font.getCharacterSet();
  if (
    Array.from(value).every((character) =>
      supported.includes(character.codePointAt(0)!),
    )
  )
    return font;
}

function lookupFont(resources: PDFDict | undefined, alias: string) {
  return resources
    ?.lookupMaybe(PDFName.of("Font"), PDFDict)
    ?.lookupMaybe(PDFName.of(alias), PDFDict);
}
