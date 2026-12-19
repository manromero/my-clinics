// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { fixtureSession, storeSession } from "@/testing/ssr-session";
import { readActivity } from "@/app/(signed-in)/activity/_lib/read-activity";
import { createClinic } from "@/app/(signed-in)/clinics/create-clinic";
import { listClinics } from "@/lib/clinics/list-clinics";
import { deleteClinic } from "@/app/(signed-in)/clinics/delete-clinic";
import { updateClinic } from "@/app/(signed-in)/clinics/update-clinic";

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
        readActivity({ year: 2026, month: 12 }, undefined, undefined),
      ).rejects.toThrow("redirect: /login");
      await expect(createClinic(new FormData())).rejects.toThrow(
        "redirect: /login",
      );
      await expect(updateClinic("1", new FormData())).rejects.toThrow(
        "redirect: /login",
      );
      expect(
        fetch.mock.calls.some(([url]) => String(url).includes("/rest/v1/")),
      ).toBe(false);
      if (state === "missing") expect(fetch).not.toHaveBeenCalled();
      else expect(fetch).toHaveBeenCalled();
    },
  );

  it("forwards the verified session token and ignores caller-supplied and cookie user IDs", async () => {
    const session = fixtureSession(3600, "fixture-refresh");
    storeSession({
      ...session,
      user: { ...session.user, id: "unverified-cookie-user" },
    });
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (input, init) => {
        const url = new URL(String(input));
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
        if (init?.method === "GET") return Response.json([]);
        if (init?.method === "PATCH") {
          expect(JSON.parse(String(init.body))).not.toHaveProperty("owner_id");
          return Response.json([{ id: "1" }]);
        }
        expect(init?.method).toBe("POST");
        expect(JSON.parse(String(init?.body))).toEqual({
          name: "Fixture",
          percentage: 27,
          owner_id: session.user.id,
        });
        return new Response(null, { status: 201 });
      });
    vi.stubGlobal("fetch", fetch);

    const form = new FormData();
    form.set("name", "Fixture");
    form.set("percentage", "27");
    form.set("active", "inactive");
    form.set("owner_id", "forged-user");
    await expect(listClinics()).resolves.toEqual({ ok: true, data: [] });
    await expect(createClinic(form)).resolves.toEqual({ status: "saved" });
    await expect(updateClinic("1", form)).resolves.toEqual({ status: "saved" });
    await expect(
      deleteClinic("9007199254740993", session.user.id),
    ).resolves.toBe("deleted");
    expect(
      fetch.mock.calls.map(([input]) => new URL(String(input)).pathname),
    ).toEqual([
      "/auth/v1/user",
      "/rest/v1/clinics",
      "/auth/v1/user",
      "/rest/v1/clinics",
      "/auth/v1/user",
      "/rest/v1/clinics",
      "/auth/v1/user",
      "/rest/v1/rpc/delete_clinic",
    ]);
  });
});
