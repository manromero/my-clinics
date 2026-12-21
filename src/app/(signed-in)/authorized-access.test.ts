// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { fixtureSession, storeSession } from "@/testing/ssr-session";
import { readActivity } from "@/lib/activity/read-activity";
import {
  beginClinicSave,
  finishClinicSave,
  cancelClinicSave,
} from "./clinics/template-actions";
import { listClinics } from "@/lib/clinics/list-clinics";
import { deleteClinic } from "@/app/(signed-in)/clinics/delete-clinic";

const draft = {
  requestId: "696b0b35-8ff0-4042-8b0b-f494f695b165",
  name: " Fixture ",
  percentage: 27,
  active: true,
  clinicId: null,
  revision: null,
  mode: "keep",
} as const;

describe("Protected data entry points", () => {
  it.each(["missing", "expired", "rejected"])(
    "denies clinic and activity data entry points when the session is %s",
    async (state) => {
      if (state !== "missing") {
        storeSession(
          fixtureSession(state === "expired" ? -1 : 3600, "invalid-refresh"),
        );
      }
      const fetch = vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(async (input) => {
          expect(new URL(String(input)).pathname).toBe(
            state === "expired" ? "/auth/v1/token" : "/auth/v1/user",
          );
          return Response.json({ message: "Invalid session" }, { status: 401 });
        });
      vi.stubGlobal("fetch", fetch);

      await expect(listClinics()).rejects.toThrow("redirect: /login");
      await expect(deleteClinic("1", "fixture-user")).rejects.toThrow(
        "redirect: /login",
      );
      await expect(
        readActivity({ year: 2026, month: 12 }, { page: 1 }),
      ).rejects.toThrow("redirect: /login");
      await expect(beginClinicSave(draft, "fixture-user")).rejects.toThrow(
        "redirect: /login",
      );
      await expect(
        finishClinicSave(draft.requestId, "fixture-user"),
      ).rejects.toThrow("redirect: /login");
      await expect(
        cancelClinicSave(draft.requestId, "fixture-user"),
      ).rejects.toThrow("redirect: /login");
      expect(
        fetch.mock.calls.some(([url]) => String(url).includes("/rest/v1/")),
      ).toBe(false);
      if (state === "missing") expect(fetch).not.toHaveBeenCalled();
      else expect(fetch).toHaveBeenCalled();
    },
  );

  it("forwards the verified session token and ignores caller-supplied and cookie user IDs", async () => {
    vi.stubEnv("SUPABASE_SECRET_API_KEY", "sb_secret_test");
    const session = fixtureSession(
      3600,
      "fixture-refresh",
      crypto.randomUUID(),
    );
    storeSession({
      ...session,
      user: { ...session.user, id: "unverified-cookie-user" },
    });
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (input, init) => {
        const url = new URL(String(input));
        if (url.pathname === "/rest/v1/rpc/begin_template_save") {
          expect(JSON.parse(String(init?.body))).toMatchObject({
            p_name: "Fixture",
            p_percentage: 27,
            p_owner: session.user.id,
            p_id: draft.requestId,
          });
          return Response.json({
            owner_id: session.user.id,
            id: draft.requestId,
            state: "ready",
            mode: "keep",
            payload: {
              clinic: null,
              revision: null,
              mode: "keep",
              sha256: null,
              bytes: null,
            },
            expires_at: new Date(Date.now() + 60_000).toISOString(),
            lease_id: null,
            lease_until: null,
            expected_sha256: null,
            expected_bytes: null,
            sha256: null,
            byte_count: null,
            validator_version: null,
            outcome: null,
          });
        }
        expect(new Headers(init?.headers).get("authorization")).toBe(
          `Bearer ${session.access_token}`,
        );
        if (url.pathname === "/auth/v1/user")
          return Response.json(session.user);
        if (url.pathname === "/rest/v1/rpc/delete_clinic") {
          expect(init?.method).toBe("POST");
          expect(JSON.parse(String(init?.body))).toEqual({
            p_id: "9007199254740993",
          });
          return Response.json("9007199254740993");
        }
        expect(url.pathname).toBe("/rest/v1/clinics");
        expect(init?.method).toBe("GET");
        return Response.json([]);
      });
    vi.stubGlobal("fetch", fetch);

    await expect(listClinics()).resolves.toEqual({ ok: true, data: [] });
    const untrusted = { ...draft, owner_id: "forged-user" };
    await expect(
      beginClinicSave(untrusted, "forged-user"),
    ).resolves.toMatchObject({ status: "failed" });
    await expect(
      beginClinicSave(untrusted, session.user.id),
    ).resolves.toMatchObject({ status: "ready" });
    await expect(
      deleteClinic("9007199254740993", session.user.id),
    ).resolves.toBe("deleted");
    expect(
      fetch.mock.calls.map(([input]) => new URL(String(input)).pathname),
    ).toEqual([
      "/auth/v1/user",
      "/rest/v1/clinics",
      "/auth/v1/user",
      "/auth/v1/user",
      "/auth/v1/user",
      "/rest/v1/rpc/begin_template_save",
      "/auth/v1/user",
      "/rest/v1/rpc/delete_clinic",
    ]);
  });
});
