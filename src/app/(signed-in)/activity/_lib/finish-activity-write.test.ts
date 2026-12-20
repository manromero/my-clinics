// @vitest-environment node

import "@/testing/ssr-session";
import { revalidatePath } from "next/cache";
import { expect, it, vi } from "vitest";
import { activityId } from "@/testing/identifiers";
import { finishActivityWrite } from "./finish-activity-write";

it("requests both fresh views only after a confirmed write", () => {
  expect(finishActivityWrite({ ok: false, reason: "unavailable" })).toBe(
    "failed",
  );
  expect(
    finishActivityWrite({
      ok: false,
      reason: "denied",
      detail: "session-changed",
    }),
  ).toBe("session-changed");
  expect(revalidatePath).not.toHaveBeenCalled();
  expect(finishActivityWrite({ ok: true, data: activityId("1") })).toBe(
    "saved",
  );
  expect(vi.mocked(revalidatePath).mock.calls).toEqual([
    ["/activity"],
    ["/summary"],
  ]);
});
