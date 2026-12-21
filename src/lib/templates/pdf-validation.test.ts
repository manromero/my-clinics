// @vitest-environment node
import { Worker } from "node:worker_threads";
import { afterEach, describe, expect, it, vi } from "vitest";
import { templateByteLimit } from "./pdf-contract";
import { validateTemplatePdf } from "./pdf-validation";

vi.mock("server-only", () => ({}));
const worker = await vi.hoisted(async () => {
  const { EventEmitter } = await import("node:events");
  return Object.assign(new EventEmitter(), { terminate: vi.fn() });
});
vi.mock("node:worker_threads", () => ({
  Worker: vi.fn(function () {
    return worker;
  }),
}));

afterEach(() => {
  vi.useRealTimers();
  worker.removeAllListeners();
  vi.clearAllMocks();
});

describe("authoritative PDF worker limits", () => {
  it("rejects empty and oversized input before starting a worker", async () => {
    await validateTemplatePdf(new Uint8Array());
    await validateTemplatePdf(new Uint8Array(templateByteLimit + 1));
    expect(Worker).not.toHaveBeenCalled();
  });

  it.each(["error", "messageerror", "exit", "timeout"])(
    "stops the worker on %s and ignores late success",
    async (failure) => {
      vi.useFakeTimers();
      const bytes = new Uint8Array(templateByteLimit + 1).subarray(1, 4);
      const pending = validateTemplatePdf(bytes);
      const options = vi.mocked(Worker).mock.calls[0][1]!;
      expect(options.workerData.bytes.buffer.byteLength).toBe(3);
      expect(options.resourceLimits).toEqual({
        maxOldGenerationSizeMb: 128,
        maxYoungGenerationSizeMb: 16,
        stackSizeMb: 4,
      });
      if (failure === "timeout") {
        vi.advanceTimersByTime(4999);
        expect(worker.terminate).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
      } else {
        worker.emit(failure);
      }
      worker.emit("message", { valid: true });
      await expect(pending).resolves.toEqual({
        valid: false,
        reason: "unreadable",
      });
      expect(worker.terminate).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});
