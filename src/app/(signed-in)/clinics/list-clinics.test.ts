import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { dataSession } from "@/testing/data-session";
import { requireSupabaseSession } from "@/lib/supabase/session";
import InvoicesPage from "../invoices/page";
import { useInvoicePdf } from "../invoices/use-invoice-pdf";
import { ClinicForm } from "./clinic-form";
import {
  listClinics,
  listInvoiceClinics,
  readMonthlyClinics,
} from "@/lib/clinics/list-clinics";
import { SavedClinics } from "./saved-clinics";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/session", () => ({ requireSupabaseSession: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../_components/signed-in-history-guard", () => ({
  SignedInPage: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("./clinic-form", () => ({ ClinicForm: vi.fn(() => null) }));
vi.mock("./delete-clinic", () => ({}));
vi.mock("../invoices/invoice-preview", () => ({}));
vi.mock("../invoices/use-invoice-pdf", () => ({
  useInvoicePdf: vi.fn(() => ({})),
}));

const row = {
  id: "9007199254740993",
  name: "Dental Sintética",
  percentage: "27.50",
  active: false,
  template_revision: "1",
};

function testClient(fetch: typeof globalThis.fetch, owner = "verified-user") {
  vi.mocked(requireSupabaseSession).mockResolvedValue(
    dataSession(fetch, owner),
  );
}

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const tables = [
  "clinics",
  "clinic_templates",
  "template_save_requests",
] as const;
type Table = (typeof tables)[number];
const columns = {
  clinics: "id::text,name,percentage::text,active,template_revision::text",
  clinic_templates: "clinic_id::text,template_id",
  template_save_requests: "id,original_filename",
};

function fixture(count: number, owner: string) {
  return Array.from({ length: count }, (_, index) => {
    const n = index + 1;
    return {
      id: String(BigInt("9007199254740992") + BigInt(index)),
      name: `${owner} ${n}`,
      active: n !== count,
      percentageBasisPoints: 2750,
      revision: String(n),
      // UUID order is the reverse of clinic order.
      template:
        n === 1 || n === 3
          ? undefined
          : {
              id: `11111111-1111-4111-8111-${String(1000 - n).padStart(12, "0")}`,
              name: `${owner}-${n}.pdf`,
            },
    };
  });
}

function cappedClient(cap: Table | "all", count = 5, owner = "verified-user") {
  const clinics = fixture(count, owner);
  const rows = clinics.map(
    ({ id, name, percentageBasisPoints, active, revision }) => ({
      id,
      name,
      percentage: String(percentageBasisPoints / 100),
      active,
      template_revision: revision,
    }),
  );
  const links = clinics.flatMap(({ id, template }) =>
    template ? [{ clinic_id: id, template_id: template.id }] : [],
  );
  const names = clinics
    .flatMap(({ template }) =>
      template ? [{ id: template.id, original_filename: template.name }] : [],
    )
    .reverse();
  const requests: { table: Table; ids?: string[] }[] = [];
  const faults = new Map<Table, "denied" | "repeat">();
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(String(input));
    const table = url.pathname.split("/").at(-1) as Table;
    const params = url.searchParams;
    const key = table === "clinic_templates" ? "clinic_id" : "id";
    const filter = params.get(key);
    const ids = filter?.startsWith("in.(")
      ? filter.slice(4, -1).split(",")
      : undefined;
    const cursor = filter?.startsWith("gt.") ? filter.slice(3) : undefined;
    const headers = new Headers(init?.headers);
    if (
      !tables.includes(table) ||
      (params.get("select") !== columns[table] &&
        !(
          table === "clinics" &&
          params.get("select") === "id::text,name,percentage::text,active"
        )) ||
      params.get("order") !== key + ".asc" ||
      (table !== "clinics" && !ids) ||
      init?.method !== "GET" ||
      headers.get("apikey") !== "sb_publishable_fixture" ||
      headers.get("authorization") !== `Bearer ${owner}-token`
    )
      return response({}, 403);
    const pageNumber =
      requests.filter((request) => request.table === table).length + 1;
    const fault = pageNumber === 2 && faults.get(table);
    requests.push({ table, ids });
    if (fault === "denied") return response({}, 403);
    const limit = Math.min(
      Number(params.get("limit") ?? count),
      cap === "all" || cap === table ? 2 : count,
    );
    function page<T>(rows: T[], id: (item: T) => string) {
      if (fault === "repeat") return response(rows.slice(0, limit));
      return response(
        rows
          .filter(
            (item) =>
              (!ids || ids.includes(id(item))) &&
              (!cursor || BigInt(id(item)) > BigInt(cursor)),
          )
          .slice(0, limit),
      );
    }
    if (table === "clinics") return page(rows, (item) => item.id);
    if (table === "clinic_templates")
      return page(links, (item) => item.clinic_id);
    return page(names, (item) => item.id);
  };
  testClient(fetch, owner);
  return {
    clinics,
    requests,
    faults,
    names,
    client: dataSession(fetch, owner).client,
  };
}

describe("Supabase clinic listing", () => {
  it.each([0, 5, 6, 105])(
    "returns only monthly fields and invoice options for all %i clinics",
    async (count) => {
      const { clinics, requests, client } = cappedClient("all", count);
      expect(await readMonthlyClinics(client)).toEqual({
        ok: true,
        data: clinics.map(({ id, name, active, percentageBasisPoints }) => ({
          id,
          name,
          active,
          percentageBasisPoints,
        })),
      });
      expect(requests.every(({ table }) => table === "clinics")).toBe(true);
      expect(await listInvoiceClinics()).toEqual({
        ok: true,
        data: clinics.map(({ id, name, active, revision, template }) => ({
          id,
          name,
          active,
          revision,
          templateId: template?.id,
          templateName: template?.name ?? null,
        })),
      });
    },
  );
  it("rejects partial monthly and invoice projections", async () => {
    const monthly = cappedClient("all");
    monthly.faults.set("clinics", "repeat");
    expect(await readMonthlyClinics(monthly.client)).toEqual({
      ok: false,
      reason: "malformed",
    });
    const invoice = cappedClient("all");
    invoice.names.shift();
    expect(await listInvoiceClinics()).toEqual({
      ok: false,
      reason: "malformed",
    });
  });

  it("preserves numeric order across decimal lengths", async () => {
    testClient(
      vi
        .fn()
        .mockResolvedValueOnce(
          response([
            { ...row, id: "9" },
            { ...row, id: "10" },
          ]),
        )
        .mockResolvedValueOnce(response([row]))
        .mockResolvedValueOnce(response([]))
        .mockResolvedValueOnce(response([])),
    );
    const result = await listClinics();
    expect(result.ok && result.data.map((clinic) => clinic.id)).toEqual([
      "9",
      "10",
      row.id,
    ]);
  });

  it.each(tables)(
    "reads the full ordered list when only %s is capped",
    async (table) => {
      const { clinics } = cappedClient(table);
      expect(await listClinics()).toEqual({ ok: true, data: clinics });
    },
  );

  it.each([0, 1, 6, 105])(
    "reads %i clinics to exhaustion with bounded metadata requests",
    async (count) => {
      const { clinics, requests } = cappedClient("all", count);
      expect(await listClinics()).toEqual({ ok: true, data: clinics });
      expect(requests.filter((r) => r.table === "clinics")).toHaveLength(
        Math.ceil(count / 2) + 1,
      );
      for (const { ids } of requests) {
        if (ids) expect(ids.length).toBeLessThanOrEqual(40);
      }
    },
  );

  it.each(tables)(
    "fails closed and can retry a denied or repeated later page of %s",
    async (table) => {
      for (const fault of ["denied", "repeat"] as const) {
        const { clinics, faults, requests } = cappedClient(table);
        faults.set(table, fault);
        expect(await listClinics()).toEqual({
          ok: false,
          reason: fault === "denied" ? "denied" : "malformed",
        });
        expect(requests.filter((r) => r.table === table)).toHaveLength(2);
        faults.clear();
        expect(await listClinics()).toEqual({ ok: true, data: clinics });
      }
    },
  );

  it("distinguishes an unreadable linked filename from an absent link and recovers", async () => {
    const { clinics, names } = cappedClient("all");
    const [missing] = names.splice(0, 1);
    expect(await listClinics()).toEqual({ ok: false, reason: "malformed" });
    names.unshift({ ...missing, original_filename: " " });
    expect(await listClinics()).toEqual({ ok: false, reason: "malformed" });
    names[0] = missing;
    expect(await listClinics()).toEqual({ ok: true, data: clinics });
  });

  it("keeps every page and template scoped to the session that started the read", async () => {
    const first = cappedClient("all", 5, "first");
    const pending = listClinics();
    const second = cappedClient("all", 5, "second");
    expect(await Promise.all([pending, listClinics()])).toEqual([
      { ok: true, data: first.clinics },
      { ok: true, data: second.clinics },
    ]);
  });

  it("shows all clinics in Clinics and Invoices and selects the last inactive template", async () => {
    const { clinics } = cappedClient("all");
    const user = userEvent.setup();
    const { unmount } = render(
      await SavedClinics({ ownerId: "verified-user" }),
    );
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
    ).toEqual(clinics.map((c) => c.name));
    await user.click(
      screen.getByRole("button", { name: "Editar verified-user 5" }),
    );
    expect(vi.mocked(ClinicForm).mock.lastCall?.[0].clinic).toEqual(clinics[4]);
    unmount();

    render(await InvoicesPage());
    const select = screen.getByRole<HTMLSelectElement>("combobox");
    expect(
      Array.from(select.options)
        .slice(1)
        .map((o) => [o.value, o.textContent]),
    ).toEqual(
      clinics.map((c) => [c.id, c.name + (c.active ? "" : " · Inactiva")]),
    );
    await user.selectOptions(select, clinics[0].id);
    expect(screen.getByText(/Esta clínica no tiene plantilla/)).toBeVisible();
    await user.selectOptions(select, clinics[4].id);
    expect(screen.getByText("Plantilla: verified-user-5.pdf")).toBeVisible();
    expect(vi.mocked(useInvoicePdf).mock.lastCall?.[0]?.templateId).toBe(
      clinics[4].template?.id,
    );
  });

  it("preserves the signed-out redirect instead of reporting a list failure", async () => {
    const fetch = vi.fn();
    testClient(fetch);
    vi.mocked(requireSupabaseSession).mockRejectedValue(
      new Error("redirect: /login"),
    );
    await expect(listClinics()).rejects.toThrow("redirect: /login");
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    { id: 9007199254740992 },
    { id: "9223372036854775808" },
    { name: " " },
    { template_revision: "0" },
    { percentage: 25 },
    { percentage: "100.01" },
    { percentage: "1.001" },
    { active: null },
  ])("rejects invalid wire DTO %j without a partial list", async (invalid) => {
    testClient(
      vi.fn().mockResolvedValue(
        response([
          { ...row, id: "1" },
          { ...row, ...invalid },
        ]),
      ),
    );
    expect(await listClinics()).toEqual({ ok: false, reason: "malformed" });
  });

  it.each([
    [401, "denied"],
    [403, "denied"],
    [409, "conflict"],
    [500, "unavailable"],
  ] as const)(
    "contains HTTP %d errors and can retry",
    async (status, reason) => {
      testClient(
        vi
          .fn()
          .mockResolvedValueOnce(
            response({ message: "sensitive transport error" }, status),
          )
          .mockResolvedValueOnce(response([])),
      );
      expect(await listClinics()).toEqual({ ok: false, reason });
      expect(await listClinics()).toEqual({ ok: true, data: [] });
    },
  );

  it.each([
    { payload: null },
    { payload: {} },
    { payload: [null] },
    { payload: [[]] },
  ])("rejects a malformed clinic response %j", async ({ payload }) => {
    testClient(vi.fn().mockResolvedValueOnce(response(payload)));
    expect(await listClinics()).toEqual({ ok: false, reason: "malformed" });
  });

  it("keeps a denied SDK response out of the Spanish retry view", async () => {
    testClient(
      vi
        .fn()
        .mockResolvedValueOnce(response({ message: "private record" }, 403)),
    );
    const { container } = render(
      await SavedClinics({ ownerId: "verified-user" }),
    );
    expect(
      screen.getByText("No se pudieron cargar las clínicas"),
    ).toBeVisible();
    expect(container).not.toHaveTextContent("private record");
  });
});
