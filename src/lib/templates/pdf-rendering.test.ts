// @vitest-environment node
import {
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  decodePDFRawStream,
} from "pdf-lib";
import { expect, it } from "vitest";
import { templateFixture } from "@/testing/pdf-fixtures";
import { renderTemplatePdf } from "./pdf-rendering";

it("paints accented text and euros and removes only form annotations", async () => {
  const template = await PDFDocument.load(await templateFixture());
  const link = template.context.register(
    template.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [10, 10, 90, 20],
    }),
  );
  template.getPage(0).node.addAnnot(link);
  const output = await renderTemplatePdf(await template.save(), {
    invoice_number: "0001 María Muñoz",
    issue_date: "27/11/2026",
    gross_amount: "1.234,56 €",
    withholding_amount: "",
    net_amount: "",
  });
  if (!output.ok) throw Error(output.error.reason);

  const pdf = await PDFDocument.load(output.bytes);
  const page = pdf.getPage(0);
  expect(pdf.catalog.has(PDFName.of("AcroForm"))).toBe(false);
  expect(page.node.Annots()?.asArray()).toEqual([link]);
  const objects = page.node.Resources()!.lookup(PDFName.of("XObject"), PDFDict);
  const appearances = objects
    .values()
    .map((ref) => {
      const stream = pdf.context.lookup(ref);
      if (!(stream instanceof PDFRawStream)) throw Error("Missing appearance");
      return new TextDecoder().decode(decodePDFRawStream(stream).decode());
    })
    .join("\n");
  expect(appearances).toContain("4D6172ED61204D75F16F7A"); // María Muñoz
  expect(appearances).toContain("312E3233342C35362080"); // 1.234,56 €
});
