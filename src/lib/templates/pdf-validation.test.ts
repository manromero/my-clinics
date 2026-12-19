// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { templateFixture } from "@/testing/pdf-fixtures";
vi.mock("server-only", () => ({}));
import { validateTemplatePdf, templateByteLimit } from "./pdf-validation";

describe("authoritative template byte validation", () => {
  it("recognizes the parser encryption rejection despite its ES5 Error subclass", async () => {
    expect(
      await validateTemplatePdf(await templateFixture({ encrypted: true })),
    ).toEqual({
      valid: false,
      reason: "encrypted",
    });
  });
  it("accepts a readable PDF with all named text fields and hashes the exact bytes", async () => {
    const bytes = await templateFixture();
    expect(await validateTemplatePdf(bytes)).toMatchObject({
      valid: true,
      bytes: bytes.length,
      sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
  });
  it("reports missing field names", async () => {
    expect(
      await validateTemplatePdf(await templateFixture({ omit: "net_amount" })),
    ).toEqual({
      valid: false,
      reason: "missing-fields",
      fields: ["net_amount"],
    });
  });
  it("rejects a named checkbox in place of a text field", async () => {
    expect(
      await validateTemplatePdf(
        await templateFixture({ wrong: "gross_amount" }),
      ),
    ).toEqual({
      valid: false,
      reason: "wrong-field-type",
      fields: ["gross_amount"],
    });
  });
  it("rejects forged PDF bytes and enforces decimal MB before parsing", async () => {
    expect(await validateTemplatePdf(new Uint8Array([1, 2, 3]))).toEqual({
      valid: false,
      reason: "unreadable",
    });
    expect(
      await validateTemplatePdf(new Uint8Array(templateByteLimit + 1)),
    ).toEqual({ valid: false, reason: "too-large" });
  });
});
