import "server-only";

import { createHash } from "node:crypto";
import { Worker } from "node:worker_threads";
import {
  checkTemplateSize,
  templateValidatorVersion,
  type PdfValidation,
} from "./pdf-contract.ts";
import type { LocalPdfValidation } from "./pdf-inspection.ts";

export async function validateTemplatePdf(
  bytes: Uint8Array,
): Promise<PdfValidation> {
  const rejection = checkTemplateSize(bytes);
  if (rejection) return rejection;

  // A Buffer or subarray may have a much larger backing store. Hash and
  // transfer only the selected bytes, independently of later caller edits.
  const snapshot = new Uint8Array(bytes);
  const size = snapshot.byteLength;
  const sha256 = createHash("sha256").update(snapshot).digest("hex");
  const result = await inspectInWorker(snapshot);
  return result.valid
    ? { valid: true, sha256, bytes: size, validator: templateValidatorVersion }
    : result;
}

function inspectInWorker(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<LocalPdfValidation> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./pdf-worker.ts", import.meta.url), {
      execArgv: [],
      // Turbopack merges its runtime globals into this object.
      workerData: { bytes },
      transferList: [bytes.buffer],
      resourceLimits: {
        maxOldGenerationSizeMb: 128,
        maxYoungGenerationSizeMb: 16,
        stackSizeMb: 4,
      },
      stderr: true,
    });
    let settled = false;
    function done(value: LocalPdfValidation) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      resolve(value);
    }
    const fail = () => done({ valid: false, reason: "unreadable" });
    const timer = setTimeout(fail, 5000);
    worker.once("message", done);
    worker.once("messageerror", fail);
    worker.once("error", fail);
    worker.once("exit", fail);
  });
}
