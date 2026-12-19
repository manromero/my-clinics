vi.mock("@/lib/templates/server", () => ({ createTemplateServer: vi.fn() }));
vi.mock("server-only", () => ({}));
import { deleteOwnedClinic } from "@/lib/clinics/delete-clinic";
import { revalidatePath } from "next/cache";
import { beforeEach, expect, it, vi } from "vitest";
import { dataSession } from "@/testing/data-session";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { deleteClinic } from "./delete-clinic";
import { createTemplateServer } from "@/lib/templates/server";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/session", () => ({
  requireSupabaseActionSession: vi.fn(),
}));

const fetch = vi.fn<typeof globalThis.fetch>();
const requireSession = vi.mocked(requireSupabaseActionSession);
const owner = "verified-owner";
const clinicId = "9223372036854775807";

beforeEach(() => {
  vi.resetAllMocks();
  requireSession.mockResolvedValue(dataSession(fetch, owner));
});

it("requires a verified matching session and a valid bigint clinic ID before calling the Data API", async () => {
  requireSession.mockRejectedValueOnce(new Error("redirect: /login"));
  await expect(deleteClinic(clinicId, owner)).rejects.toThrow("/login");
  expect(await deleteClinic(clinicId, "other-owner")).toBe("session-changed");
  expect(await deleteClinic("9223372036854775808", owner)).toBe("failed");
  expect(fetch).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("calls the scoped RPC with the exact ID and invalidates every consumer after deletion", async () => {
  fetch.mockResolvedValue(Response.json(clinicId));
  expect(await deleteClinic(clinicId, owner)).toBe("deleted");
  expect(fetch).toHaveBeenCalledExactlyOnceWith(
    "https://myclinics.example/rest/v1/rpc/delete_clinic",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ p_id: clinicId }),
    }),
  );
  expect(revalidatePath).toHaveBeenCalledTimes(4);
  expect(revalidatePath).toHaveBeenCalledWith("/clinics");
  expect(revalidatePath).toHaveBeenCalledWith("/activity");
  expect(revalidatePath).toHaveBeenCalledWith("/summary");
  expect(revalidatePath).toHaveBeenCalledWith("/invoices");
});

it.each([
  [200, 1, "malformed"],
  [200, "1", "malformed"],
  [403, { message: "sensitive permission failure" }, "denied"],
  [409, { code: "23503", message: "other private reference" }, "conflict"],
  [503, { message: "private outage" }, "unavailable"],
] as const)(
  "classifies a %d reply without exposing details or invalidating",
  async (status, body, reason) => {
    fetch.mockImplementation(async () => Response.json(body, { status }));
    expect(await deleteOwnedClinic(clinicId, owner)).toEqual({
      ok: false,
      reason,
    });
    expect(await deleteClinic(clinicId, owner)).toBe("failed");
    expect(revalidatePath).not.toHaveBeenCalled();
  },
);

it.each([
  ["23503", "Clinic has saved activity", "linked-activity"],
  ["23503", "Other reference", "failed"],
  ["42501", "Clinic is unavailable", "missing"],
])("maps %s %j to %s without refreshing", async (code, message, result) => {
  fetch.mockResolvedValue(Response.json({ code, message }, { status: 409 }));
  expect(await deleteClinic(clinicId, owner)).toBe(result);
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("attempts only the affected guarded UUID after successful deletion and preserves deletion on cleanup failure", async () => {
  const diagnostic = vi.spyOn(console, "error").mockImplementation(() => {});
  const cleanupAffected = vi
    .fn()
    .mockRejectedValue(new Error("private storage unavailable"));
  vi.mocked(createTemplateServer).mockReturnValue({ cleanupAffected } as never);
  fetch.mockResolvedValue(Response.json(clinicId));
  expect(
    await deleteClinic(clinicId, owner, "67fc6b3f-d2ad-4bdb-ae83-18465bc9ab60"),
  ).toBe("deleted");
  expect(cleanupAffected).toHaveBeenCalledExactlyOnceWith(
    "67fc6b3f-d2ad-4bdb-ae83-18465bc9ab60",
  );
  expect(diagnostic).toHaveBeenCalledExactlyOnceWith(
    "Unexpected data operation failure",
    "cleanupAffected",
  );
  diagnostic.mockRestore();
});

it("does not clean any bytes when activity blocks clinic deletion", async () => {
  fetch.mockResolvedValue(
    Response.json(
      { code: "23503", message: "Clinic has saved activity" },
      { status: 409 },
    ),
  );
  expect(
    await deleteClinic(clinicId, owner, "67fc6b3f-d2ad-4bdb-ae83-18465bc9ab60"),
  ).toBe("linked-activity");
  expect(createTemplateServer).not.toHaveBeenCalled();
});
