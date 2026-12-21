// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { dataSession } from "@/testing/data-session";
import { readMonthlyActivity } from "./read-monthly-activity";

vi.mock("server-only", () => ({}));

const period = { year: 2026, month: 11 };
const historicalId = "9007199254740993";
const emptyInactiveId = "9007199254740992";
const clinics = [
  { id: "1", name: "Activa", active: true },
  { id: "2", name: "Sin actividad", active: true },
  { id: emptyInactiveId, name: "Inactiva sin actividad", active: false },
  { id: historicalId, name: "Histórica", active: false },
].map((clinic) => ({ ...clinic, percentage: "20" }));
const zero = { price: "0", gross: "0", net: "0", row_count: "0" };
const active = {
  clinic_id: "1",
  price: "90071992547409.93",
  gross: "37.01",
  net: "30.95",
  row_count: "50",
};
const history = {
  clinic_id: historicalId,
  price: "-1.01",
  gross: "-0.2400",
  net: "-0.21",
  row_count: "2",
};
const month = {
  price: "90071992547408.92",
  gross: "36.77",
  net: "30.74",
  row_count: "52",
  clinics: [active, history],
};

function read(data: unknown, clinic?: string, status = 200) {
  const { client } = dataSession(async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === "/rest/v1/clinics")
      return Response.json(url.searchParams.has("id") ? [] : clinics);
    expect(url.pathname).toBe("/rest/v1/rpc/activity_period_totals");
    expect(JSON.parse(String(init?.body))).toEqual({
      p_start: "2026-11-01",
      p_end: "2026-12-01",
    });
    return Response.json(data, { status });
  }, "owner");
  return readMonthlyActivity(client, period, clinic);
}

async function load(data: unknown, clinic?: string) {
  const result = await read(data, clinic);
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

describe("saved monthly groups", () => {
  it.each([
    ["-2", "-1.70", "18", "15.30"],
    ["-10", "-8.50", "10", "8.50"],
  ])(
    "includes an inactive clinic's expense with gross %s",
    async (gross, net, totalGross, totalNet) => {
      const summary = await load({
        price: "90",
        gross: totalGross,
        net: totalNet,
        row_count: "2",
        clinics: [
          {
            clinic_id: "1",
            price: "100",
            gross: "20",
            net: "17",
            row_count: "1",
          },
          { clinic_id: historicalId, price: "-10", gross, net, row_count: "1" },
        ],
      });
      expect(summary.totals).toEqual({
        priceCents: BigInt(9000),
        grossCents: BigInt(totalGross) * BigInt(100),
        netCents: BigInt(totalNet.replace(".", "")),
        rowCount: 2,
      });
    },
  );

  it("combines all saved groups without rounding amounts or IDs", async () => {
    const summary = await load(month);
    expect(
      summary.clinics.map(({ clinic, totals }) => [clinic.id, totals.rowCount]),
    ).toEqual([
      ["1", 50],
      [historicalId, 2],
    ]);
    expect(summary.clinicOptions.map(({ id }) => id)).toEqual([
      "1",
      "2",
      historicalId,
    ]);
    expect(summary.totals).toEqual({
      priceCents: BigInt("9007199254740892"),
      grossCents: BigInt(3677),
      netCents: BigInt(3074),
      rowCount: 52,
    });
    expect((await load(month, "3")).scope.clinicId).toBeNull();
  });

  it("keeps clinics with zero earnings only when they have saved rows", async () => {
    const saved = { ...zero, row_count: "1" };
    const data = { ...saved, clinics: [{ ...saved, clinic_id: "2" }] };
    const summary = await load(data);
    expect(summary.clinics.map(({ clinic }) => clinic.id)).toEqual(["2"]);
    expect(summary.totals).toMatchObject({ netCents: BigInt(0), rowCount: 1 });
    expect(await load(data, "1")).toMatchObject({
      scope: { clinicId: "1" },
      clinics: [],
      totals: { rowCount: 0 },
    });
  });

  it("preserves the historical selection after its last row leaves", async () => {
    const summary = await load(month, historicalId);
    expect(summary.clinics.map(({ clinic }) => clinic.id)).toEqual([
      historicalId,
    ]);
    expect(summary.totals).toEqual({
      priceCents: BigInt(-101),
      grossCents: BigInt(-24),
      netCents: BigInt(-21),
      rowCount: 2,
    });
    const empty = await load({ ...active, clinics: [active] }, historicalId);
    expect(empty.scope.clinicId).toBe(historicalId);
    expect(empty.clinicOptions.map(({ id }) => id)).toContain(historicalId);
    expect(empty.clinics).toEqual([]);
    expect(empty.totals.rowCount).toBe(0);
  });

  it("distinguishes a valid empty month from a failed read", async () => {
    expect(await load({ ...zero, clinics: [] })).toMatchObject({
      clinics: [],
      totals: { rowCount: 0 },
    });
    expect(await read({ code: "42501" }, undefined, 403)).toEqual({
      ok: false,
      reason: "denied",
    });
    expect(await read({}, undefined, 400)).toEqual({
      ok: false,
      reason: "unavailable",
    });
  });

  it.each([
    { clinics: null },
    { clinics: [] },
    { clinics: [active, active] },
    { clinics: [active, { ...history, clinic_id: "3" }] },
    { clinics: [active, { ...history, row_count: "0" }] },
    { clinics: [active, { ...history, row_count: "9007199254740993" }] },
    { clinics: [active, { ...history, net: "-0.211" }] },
    { row_count: "51" },
    { price: "90071992547408.91" },
    { gross: 36.77 },
    { net: "0" },
  ])(
    "rejects malformed or incomplete groups even outside the filter %j",
    async (invalid) => {
      expect(await read({ ...month, ...invalid }, "1")).toEqual({
        ok: false,
        reason: "malformed",
      });
    },
  );
});
