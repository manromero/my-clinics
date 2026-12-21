// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { inspectTemplatePdf } from "./pdf-inspection";
import { padTemplate, templateFixture } from "@/testing/pdf-fixtures";
import { templateByteLimit, templateValidatorVersion } from "./pdf-contract";
vi.mock("server-only", () => ({}));
import { validateTemplatePdf } from "./pdf-validation";

describe("local and authoritative PDF contract using actual bytes", () => {
  it("agrees on valid, exact boundary, overflow, corrupt, encrypted, missing and wrong text fields", async () => {
    const valid = await templateFixture();
    const cases = [
      [new Uint8Array(), { valid: false, reason: "unreadable" }],
      [valid, { valid: true }],
      [padTemplate(valid, templateByteLimit), { valid: true }],
      [
        padTemplate(valid, templateByteLimit + 1),
        { valid: false, reason: "too-large" },
      ],
      [
        new TextEncoder().encode("%PDF-corrupt"),
        { valid: false, reason: "unreadable" },
      ],
      [
        await templateFixture({ encrypted: true }),
        { valid: false, reason: "encrypted" },
      ],
      [
        await templateFixture({ omit: "net_amount" }),
        { valid: false, reason: "missing-fields", fields: ["net_amount"] },
      ],
      [
        await templateFixture({ wrong: "issue_date" }),
        { valid: false, reason: "wrong-field-type", fields: ["issue_date"] },
      ],
      [
        await templateFixture({ omit: "net_amount", wrong: "issue_date" }),
        { valid: false, reason: "missing-fields", fields: ["net_amount"] },
      ],
    ] as const;
    for (const [bytes, expected] of cases) {
      expect(await inspectTemplatePdf(bytes)).toEqual(expected);
      expect(await validateTemplatePdf(bytes)).toEqual(
        expected.valid
          ? {
              valid: true,
              bytes: bytes.byteLength,
              sha256: createHash("sha256").update(bytes).digest("hex"),
              validator: templateValidatorVersion,
            }
          : expected,
      );
    }
  }, 20_000);

  it("binds the hash and size to the inspected slice even if the caller changes it", async () => {
    const pdf = await templateFixture();
    const bytes = Buffer.concat([Buffer.from("prefix"), pdf]).subarray(6);
    const pending = validateTemplatePdf(bytes);
    bytes.fill(0);
    await expect(pending).resolves.toEqual({
      valid: true,
      bytes: pdf.length,
      sha256: createHash("sha256").update(pdf).digest("hex"),
      validator: templateValidatorVersion,
    });
  });
});
