import { parentPort, workerData } from "node:worker_threads";
import { inspectTemplatePdf } from "./pdf-inspection.ts";

if (!parentPort || !(workerData?.bytes instanceof Uint8Array))
  throw new Error("Invalid PDF worker input");
parentPort.postMessage(await inspectTemplatePdf(workerData.bytes));
