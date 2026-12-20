// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { createTemplateServer } from "@/lib/templates/server";
import { TemplateError } from "@/lib/templates/infrastructure";
import {
  beginClinicSave,
  finishClinicSave,
  cancelClinicSave,
} from "./template-actions";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/session", () => ({
  requireSupabaseActionSession: vi.fn(),
}));
vi.mock("@/lib/templates/server", () => ({ createTemplateServer: vi.fn() }));
const requestId = "67fc6b3f-d2ad-4bdb-ae83-18465bc9ab60";
const server = {
  begin: vi.fn(),
  outcome: vi.fn(),
  validate: vi.fn(),
  commit: vi.fn(),
  cancel: vi.fn(),
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(requireSupabaseActionSession).mockResolvedValue({
    client: {},
    user: { id: "owner" },
  } as never);
  vi.mocked(createTemplateServer).mockReturnValue(server as never);
  server.outcome.mockResolvedValue(null);
  server.cancel.mockResolvedValue({ outcome: null, cleanupPending: false });
  server.commit.mockResolvedValue({
    clinicId: "1",
    revision: "3",
    templateId: null,
    cleanupPending: false,
  });
});
it("verifies every action session and preserves session redirects", async () => {
  vi.mocked(requireSupabaseActionSession).mockRejectedValue(
    new Error("redirect login"),
  );
  await expect(finishClinicSave(requestId, "owner")).rejects.toThrow(
    "redirect login",
  );
  await expect(cancelClinicSave(requestId, "owner")).rejects.toThrow(
    "redirect login",
  );
  expect(server.commit).not.toHaveBeenCalled();
});
it("uses authoritative validation before committing even when local inspection was bypassed", async () => {
  server.validate.mockResolvedValue({
    valid: false,
    reason: "missing-fields",
    fields: ["net_amount"],
  });
  expect(await finishClinicSave(requestId, "owner")).toMatchObject({
    status: "failed",
    reset: true,
    message: expect.stringContaining("net_amount"),
  });
  expect(server.commit).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("retires a failed validation lease while preserving retry values", async () => {
  server.validate.mockRejectedValue(new Error("download unavailable"));
  expect(await finishClinicSave(requestId, "owner")).toMatchObject({
    status: "failed",
    reset: true,
  });
  expect(server.cancel).toHaveBeenCalledWith(requestId);
  expect(server.commit).not.toHaveBeenCalled();
});
it("resolves a lost commit reply from its recorded outcome and invalidates every consumer", async () => {
  server.outcome.mockResolvedValue({
    clinicId: "1",
    revision: "3",
    templateId: null,
    cleanupPending: true,
  });
  expect(await finishClinicSave(requestId, "owner")).toEqual({
    status: "saved",
    cleanupPending: true,
    target: { id: "1", revision: "3", templateId: null },
  });
  expect(server.validate).not.toHaveBeenCalled();
  expect(server.commit).not.toHaveBeenCalled();
  for (const route of ["/clinics", "/invoices", "/activity", "/summary"])
    expect(revalidatePath).toHaveBeenCalledWith(route);
});
it("returns revision conflicts with explicit recovery guidance", async () => {
  server.commit.mockRejectedValue(new TemplateError("PT409"));
  expect(await finishClinicSave(requestId, "owner")).toMatchObject({
    status: "failed",
    reset: true,
    message: expect.stringContaining("Otra sesión"),
  });
});
it("Cancel after an uncertain successful Save reports saved rather than undoing it", async () => {
  server.cancel.mockResolvedValue({
    outcome: {
      clinicId: "1",
      revision: "3",
      templateId: null,
      cleanupPending: false,
    },
    cleanupPending: false,
  });
  expect(await cancelClinicSave(requestId, "owner")).toEqual({
    status: "saved",
    cleanupPending: false,
    target: { id: "1", revision: "3", templateId: null },
  });
});
it("treats cancellation of a never-created reservation as an owner-scoped no-op", async () => {
  server.cancel.mockRejectedValue(new TemplateError("42501"));
  expect(await cancelClinicSave(requestId, "owner")).toEqual({
    status: "cancelled",
    cleanupPending: false,
  });
});
it("rejects malformed keys before starting a save or trusting its outcome", async () => {
  const input = {
    name: "Clinic",
    percentage: 25.5,
    active: true,
    mode: "keep",
    requestId,
    clinicId: "1",
    revision: "1",
  } as const;
  for (const invalid of [
    { clinicId: "0" },
    { revision: "9223372036854775808" },
    { requestId: "1" },
  ])
    expect(
      (await beginClinicSave({ ...input, ...invalid }, "owner")).status,
    ).toBe("failed");
  expect(server.begin).not.toHaveBeenCalled();
  server.outcome.mockResolvedValue({
    clinicId: "1",
    revision: "2",
    templateId: "3",
    cleanupPending: false,
  });
  expect((await finishClinicSave(requestId, "owner")).status).toBe("failed");
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("validates clinic fields before invoking the privileged reservation", async () => {
  expect(
    (await beginClinicSave({ ...draft, name: " ", percentage: 101 }, "owner"))
      .status,
  ).toBe("invalid");
  expect(server.begin).not.toHaveBeenCalled();
});

const draft = {
  requestId,
  clinicId: null,
  revision: null,
  name: "Centro",
  percentage: 25,
  active: true,
  mode: "keep",
} as const;

it("protects new and in-flight drafts from a different owner before any privileged access", async () => {
  expect(await beginClinicSave(draft, "old-owner")).toMatchObject({
    status: "failed",
  });
  expect(await finishClinicSave(requestId, "old-owner")).toMatchObject({
    status: "failed",
  });
  expect(await cancelClinicSave(requestId, "old-owner")).toMatchObject({
    status: "failed",
  });
  expect(createTemplateServer).not.toHaveBeenCalled();
  expect(revalidatePath).not.toHaveBeenCalled();
});
it("validates the submitted length before trimming and passes normalized values and exact IDs", async () => {
  const name = "🦷".repeat(200);
  server.begin.mockResolvedValue({ requestId });
  for (const input of [
    draft,
    {
      ...draft,
      clinicId: "9007199254740993",
      revision: "9007199254740994",
      active: false,
    },
  ]) {
    expect(
      await beginClinicSave({ ...input, name: " " + name }, "owner"),
    ).toMatchObject({
      status: "invalid",
      nameError: expect.stringContaining("200"),
    });
    for (const percentage of [NaN, Infinity, -0.01, 1.001, 100.01]) {
      expect(
        await beginClinicSave({ ...input, percentage }, "owner"),
      ).toMatchObject({
        status: "invalid",
        percentageError: expect.any(String),
      });
    }
    expect(await beginClinicSave({ ...input, name }, "owner")).toMatchObject({
      status: "ready",
    });
    expect(server.begin).toHaveBeenLastCalledWith({ ...input, name });
    expect(
      await beginClinicSave({ ...input, name: "  Centro  " }, "owner"),
    ).toMatchObject({ status: "ready" });
    expect(server.begin).toHaveBeenLastCalledWith(input);
  }
  expect(server.begin).toHaveBeenCalledTimes(4);
});
it("rejects malformed state or a revision on creation", async () => {
  for (const bad of [
    { active: false },
    { active: "false" },
    { revision: "1" },
    { clinicId: "2" },
  ]) {
    expect(
      (await beginClinicSave({ ...draft, ...bad } as typeof draft, "owner"))
        .status,
    ).toBe("failed");
  }
  expect(server.begin).not.toHaveBeenCalled();
});
it("preserves framework errors outside the save boundary", async () => {
  vi.mocked(revalidatePath).mockImplementationOnce(() => {
    throw Error("framework");
  });
  await expect(finishClinicSave(requestId, "owner")).rejects.toThrow(
    "framework",
  );
});
