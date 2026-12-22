// @vitest-environment node

import { describe, expect, it, vi } from "vitest";
import { fixtureSession, storeSession } from "@/testing/ssr-session";
import { monthlyMeasures } from "@/lib/monthly-measures/monthly-measures";
import { readMonthlyActivity } from "@/lib/monthly-scope/read-monthly-activity";
import { requireSupabaseSession } from "@/lib/supabase/session";
import { deleteActivity } from "./write-activity";
import { readActivity } from "./read-activity";

async function loadPage(
  period: { year: number; month: number },
  clinic: string,
  page: number,
) {
  const result = await readActivity(period, { clinic, page });
  if (!result.ok) throw new Error(result.reason);
  return result.data;
}

describe("Activity reads with a verified session", () => {
  it("reads exact scoped activity using the current owner after an account change", async () => {
    const activeId = "9007199254740993";
    const historicalId = "9007199254740995";
    const clinic = (id: string, active: boolean) => ({
      id,
      name: id,
      percentage: "30.5000",
      active,
    });
    const exact = "9007199254740993.27";
    const totals = {
      price: exact,
      gross: "-0.10",
      net: "-0.09",
      row_count: "1",
    };
    let session = fixtureSession(3600, "first-account");
    storeSession(session);
    const calls: string[] = [];
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockImplementation(async (input, init) => {
        const url = new URL(String(input));
        expect(new Headers(init?.headers).get("authorization")).toBe(
          `Bearer ${session.access_token}`,
        );
        if (url.pathname === "/auth/v1/user")
          return Response.json(session.user);
        const secondAccount = session.refresh_token === "second-account";
        if (url.pathname === "/rest/v1/clinics") {
          if (url.searchParams.has("id")) return Response.json([]);
          return Response.json(
            secondAccount
              ? []
              : [
                  clinic(activeId, true),
                  clinic(historicalId, false),
                  clinic("9007199254740996", false),
                ],
          );
        }
        if (url.pathname.endsWith("/activity_period_totals")) {
          const { p_start, p_end, p_clinic_id } = JSON.parse(
            String(init?.body),
          );
          expect([p_start, p_end]).toEqual(["9999-12-01", "10000-01-01"]);
          calls.push(p_clinic_id ?? "all");
          if (secondAccount)
            return Response.json({
              price: "0",
              gross: "0",
              net: "0",
              row_count: "0",
              clinics: [],
            });
          return Response.json({
            ...totals,
            clinics: [{ clinic_id: historicalId, ...totals }],
          });
        }
        expect(url.pathname).toBe("/rest/v1/activity");
        expect(url.searchParams.getAll("activity_date")).toEqual([
          "gte.9999-12-01",
          "lt.10000-01-01",
        ]);
        if (url.searchParams.get("select") === "activity_date") {
          expect(url.searchParams.get("order")).toBe("id.desc");
          expect(url.searchParams.get("limit")).toBe("1");
          expect(url.searchParams.has("clinic_id")).toBe(false);
          expect(url.searchParams.has("offset")).toBe(false);
          return Response.json(
            secondAccount ? [] : [{ activity_date: "9999-12-02" }],
          );
        }
        expect(url.searchParams.get("clinic_id")).toBe(`eq.${historicalId}`);
        expect(url.searchParams.get("order")).toBe("activity_date.desc,id.asc");
        expect(url.searchParams.get("select")).toContain(
          "activity_key:id::text",
        );
        return Response.json([
          {
            activity_key: activeId,
            clinic_key: historicalId,
            activity_date: "9999-12-31",
            description: null,
            calculation_mode: "direct",
            price: exact,
            gross: "-0.10",
            net: "-0.09",
            applied_percentage: "30.5000",
            applied_irpf: "15",
          },
        ]);
      });
    vi.stubGlobal("fetch", fetch);

    const period = { year: 9999, month: 12 };
    const first = await loadPage(period, historicalId, 1);
    expect(first?.scope.clinicId).toBe(historicalId);
    expect(first?.clinicOptions.map(({ id }) => id)).toEqual([
      activeId,
      historicalId,
    ]);
    expect(first?.rows).toMatchObject([
      {
        id: activeId,
        date: "9999-12-31",
        priceCents: BigInt("900719925474099327"),
        grossCents: BigInt("-10"),
        netCents: BigInt("-9"),
        appliedPercentageBasisPoints: 3050,
      },
    ]);
    expect(first?.totals.priceCents).toBe(BigInt("900719925474099327"));
    const { client } = await requireSupabaseSession();
    const summary = await readMonthlyActivity(client, period, historicalId);
    if (!summary.ok) throw new Error(summary.reason);
    expect(summary.data.scope).toEqual(first.scope);
    expect(monthlyMeasures(summary.data.totals)).toEqual(
      monthlyMeasures(first.totals),
    );
    expect(monthlyMeasures(first.totals).map(({ value }) => value)).toEqual([
      "9.007.199.254.740.993,27\u00a0€",
      "-0,10\u00a0€",
      "0,01\u00a0€",
      "-0,09\u00a0€",
      "1",
    ]);
    expect(first?.lastEntered).toBe("9999-12-02");
    session = fixtureSession(7200, "second-account", "second-owner");
    storeSession(session);
    const second = await loadPage(period, historicalId, 1);
    expect(second).toMatchObject({
      scope: { clinicId: null },
      rows: [],
      clinicOptions: [],
      totals: {
        rowCount: 0,
        priceCents: BigInt("0"),
        grossCents: BigInt("0"),
        netCents: BigInt("0"),
      },
      lastEntered: undefined,
    });
    expect(calls).toEqual(["all", "all", "all"]);
  });

  it("fills each activity page past the API response cap and retains complete totals", async () => {
    const session = fixtureSession(3600, "fixture-refresh");
    storeSession(session);
    const offsets: number[] = [];
    let fail = true;
    let count = 103;
    let repeated = false;
    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof globalThis.fetch>()
        .mockImplementation(async (input, init) => {
          const url = new URL(String(input));
          expect(new Headers(init?.headers).get("authorization")).toBe(
            `Bearer ${session.access_token}`,
          );
          if (url.pathname === "/auth/v1/user")
            return Response.json(session.user);
          if (url.pathname === "/rest/v1/clinics")
            return Response.json(
              url.searchParams.has("id")
                ? []
                : [
                    {
                      id: "1",
                      name: "Test clinic",
                      active: true,
                      percentage: "0",
                    },
                  ],
            );
          if (url.pathname.endsWith("/activity_period_totals")) {
            const totals = {
              price: count + ".00",
              gross: "0",
              net: "0",
              row_count: String(count),
            };
            return Response.json({
              ...totals,
              clinics: [{ clinic_id: "1", ...totals }],
            });
          }
          if (url.pathname.endsWith("/delete_activity")) {
            const { p_id } = JSON.parse(String(init?.body));
            expect(p_id).toBe("9007199254741093");
            count--;
            return Response.json(p_id);
          }
          expect(url.pathname).toBe("/rest/v1/activity");
          if (url.searchParams.get("select") === "activity_date")
            return Response.json([{ activity_date: "2026-12-01" }]);
          const offset = Number(url.searchParams.get("offset"));
          const limit = Number(url.searchParams.get("limit"));
          offsets.push(offset);
          if (fail)
            return Response.json(
              { message: "Fixture read failure" },
              { status: 400 },
            );
          return Response.json(
            Array.from(
              { length: Math.min(limit, 2, count - offset) },
              (_, index) => ({
                activity_key: String(
                  BigInt("9007199254740993") +
                    BigInt(repeated ? index : offset + index),
                ),
                clinic_key: "1",
                activity_date: "2026-12-31",
                description: null,
                calculation_mode: "percentage",
                price: "1",
                gross: "0",
                net: "0",
                applied_percentage: "0",
                applied_irpf: "15",
              }),
            ),
          );
        }),
    );
    const period = { year: 2026, month: 12 };
    await expect(
      readActivity(period, { clinic: "1", page: 3 }),
    ).resolves.toEqual({ ok: false, reason: "unavailable" });
    fail = false;
    const result = await loadPage(period, "1", 3);
    const { client } = await requireSupabaseSession();
    const summary = await readMonthlyActivity(client, period, "1");
    if (!summary.ok) throw new Error(summary.reason);
    expect(summary.data.scope).toEqual(result.scope);
    expect(monthlyMeasures(summary.data.totals)).toEqual(
      monthlyMeasures(result.totals),
    );
    expect(monthlyMeasures(result.totals).map(({ value }) => value)).toEqual([
      "103,00\u00a0€",
      "0,00\u00a0€",
      "0,00\u00a0€",
      "0,00\u00a0€",
      "103",
    ]);
    expect(result).toMatchObject({
      scope: { clinicId: "1" },
      page: 3,
      pageCount: 3,
      totals: { rowCount: 103, priceCents: BigInt("10300") },
    });
    expect(offsets).toEqual([100, 100, 102]);
    expect(result?.rows.map(({ id }) => id)).toEqual([
      "9007199254741093",
      "9007199254741094",
      "9007199254741095",
    ]);
    // Removing the only record on the last page must select the previous full page.
    count = 101;
    const last = await loadPage(period, "1", 3);
    expect(last.rows).toHaveLength(1);
    expect(await deleteActivity(last.rows[0].id, session.user.id)).toEqual({
      ok: true,
      data: last.rows[0].id,
    });
    const corrected = await loadPage(period, "1", 3);
    const first = await loadPage(period, "1", 1);
    expect(corrected).toMatchObject({
      page: 2,
      pageCount: 2,
      totals: { rowCount: 100, priceCents: BigInt(10000) },
    });
    expect([...first.rows, ...corrected.rows].map((row) => row.id)).toEqual(
      Array.from({ length: 100 }, (_, i) =>
        String(BigInt("9007199254740993") + BigInt(i)),
      ),
    );
    repeated = true;
    await expect(
      readActivity(period, { clinic: "1", page: 2 }),
    ).resolves.toEqual({ ok: false, reason: "malformed" });
  });
});
