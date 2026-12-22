// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { fixtureSession, storeSession } from "@/testing/ssr-session";
import { deleteActivity, saveActivity } from "./write-activity";

describe("Activity writes with a verified session", () => {
  it("writes only validated activity inputs through the verified owner's RPC", async () => {
    const session = fixtureSession(3600, "activity-refresh");
    storeSession(session);
    const payloads: unknown[] = [];
    const clinicId = "9007199254740993";
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const url = new URL(String(input));
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Bearer ${session.access_token}`,
      );
      if (url.pathname === "/auth/v1/user") return Response.json(session.user);
      expect(url.pathname).toBe("/rest/v1/rpc/create_activity");
      const payload = JSON.parse(String(init?.body));
      payloads.push(payload);
      return payload.p_clinic_id === clinicId
        ? Response.json("9007199254740995")
        : Response.json(
            { code: "42501", message: "Clinic is unavailable" },
            { status: 403 },
          );
    });
    vi.stubGlobal("fetch", fetch);

    const target = { month: "2026-12" };
    const owner = session.user.id;
    const draft = {
      date: "2026-12-01",
      clinicId,
      description: null,
      calculationMode: "percentage",
      priceCents: "-900719925474099327",
      directCents: null,
      appliedPercentageBasisPoints: 9999,
      grossCents: "99999",
    };
    await expect(
      saveActivity(target, owner, { ...draft, date: "2027-01-01" }),
    ).resolves.toMatchObject({ ok: false, detail: "invalid" });
    await expect(
      saveActivity(target, owner, { ...draft, directCents: "0" }),
    ).resolves.toMatchObject({ ok: false, detail: "invalid" });
    await expect(
      saveActivity(target, owner, { ...draft, clinicId: null }),
    ).resolves.toMatchObject({ ok: false, detail: "invalid" });
    await expect(
      saveActivity(target, "previous-owner", draft),
    ).resolves.toMatchObject({ ok: false, detail: "session-changed" });
    expect(payloads).toEqual([]);

    await expect(saveActivity(target, owner, draft)).resolves.toMatchObject({
      ok: true,
    });
    await expect(
      saveActivity(target, owner, {
        ...draft,
        calculationMode: "direct",
        priceCents: "0",
        directCents: "0",
      }),
    ).resolves.toMatchObject({ ok: true });
    await expect(
      saveActivity(target, owner, { ...draft, clinicId: "22" }),
    ).resolves.toMatchObject({ ok: false, detail: "clinic-unavailable" });
    expect(payloads).toEqual([
      {
        p_clinic_id: clinicId,
        p_activity_date: draft.date,
        p_description: null,
        p_price: "-9007199254740993.27",
        p_calculation_mode: "percentage",
        p_direct_amount: null,
      },
      {
        p_clinic_id: clinicId,
        p_activity_date: draft.date,
        p_description: null,
        p_price: "0.00",
        p_calculation_mode: "direct",
        p_direct_amount: "0.00",
      },
      {
        p_clinic_id: "22",
        p_activity_date: draft.date,
        p_description: null,
        p_price: "-9007199254740993.27",
        p_calculation_mode: "percentage",
        p_direct_amount: null,
      },
    ]);
  });

  it("passes only editable values and the exact row ID to the owner RPCs", async () => {
    const session = fixtureSession(3600, "activity-correction-refresh");
    storeSession(session);
    const id = "9007199254740995";
    const calls: [string, unknown][] = [];
    const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
      const { pathname } = new URL(String(input));
      expect(new Headers(init?.headers).get("authorization")).toBe(
        `Bearer ${session.access_token}`,
      );
      if (pathname === "/auth/v1/user") return Response.json(session.user);
      const body = JSON.parse(String(init?.body));
      calls.push([pathname, body]);
      return body.p_id === id
        ? Response.json(id)
        : Response.json(
            { code: "42501", message: "Activity is unavailable" },
            { status: 403 },
          );
    });
    vi.stubGlobal("fetch", fetch);

    const owner = session.user.id;
    const draft = {
      date: "2022-01-28",
      clinicId: "9007199254740993",
      description: "  Corrección  ",
      calculationMode: "direct",
      priceCents: "-12000",
      directCents: "-802",
      appliedPercentageBasisPoints: 9999,
      appliedIrpfBasisPoints: 9999,
    };
    await expect(
      saveActivity({ id }, "previous-owner", draft),
    ).resolves.toMatchObject({ ok: false, detail: "session-changed" });
    await expect(deleteActivity(id, "previous-owner")).resolves.toMatchObject({
      ok: false,
      detail: "session-changed",
    });
    await expect(
      deleteActivity("9223372036854775808", owner),
    ).resolves.toMatchObject({ ok: false, detail: "invalid" });
    expect(calls).toEqual([]);

    await expect(saveActivity({ id }, owner, draft)).resolves.toMatchObject({
      ok: true,
    });
    await expect(deleteActivity(id, owner)).resolves.toMatchObject({
      ok: true,
    });
    expect(calls).toEqual([
      [
        "/rest/v1/rpc/update_activity",
        {
          p_id: id,
          p_clinic_id: draft.clinicId,
          p_activity_date: draft.date,
          p_description: "Corrección",
          p_price: "-120.00",
          p_calculation_mode: "direct",
          p_direct_amount: "-8.02",
        },
      ],
      ["/rest/v1/rpc/delete_activity", { p_id: id }],
    ]);
    await expect(
      saveActivity({ id: "7" }, owner, draft),
    ).resolves.toMatchObject({ ok: false, detail: "edit-unavailable" });
    await expect(deleteActivity("7", owner)).resolves.toMatchObject({
      ok: false,
      detail: "activity-unavailable",
    });
  });
});
