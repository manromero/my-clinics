import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { flushSync } from "react-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvoiceForm } from "./invoice-form";
import { ContinuityDrafts, DraftStore } from "../_components/continuity-drafts";
import {
  createDataRefresh,
  dataRevisionKey,
  invalidateInvoice,
} from "../_components/data-invalidation";
import { invoiceFilename } from "@/lib/invoices/invoice";
import type { InvoiceClinic } from "@/lib/invoices/invoice-template";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  fill: vi.fn(),
  fetch: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/invoices/fill-invoice-pdf", () => ({
  fillInvoicePdf: mocks.fill,
}));
vi.mock("./invoice-preview", () => ({
  InvoicePreview: ({
    bytes,
    onError,
  }: {
    bytes: Uint8Array;
    onError: () => void;
  }) => (
    <div>
      <span>PDF {bytes[0]}</span>
      <button onClick={onError}>Simulate renderer failure</button>
    </div>
  ),
}));
// Short stand-ins for the identifiers validated by listInvoiceClinics.
const clinics = [
  {
    id: "1",
    name: "Clínica Ángela",
    active: true,
    templateName: "uno.pdf",
    templateId: "a",
    revision: "1",
  },
  {
    id: "2",
    name: "Inactive fixture",
    active: false,
    templateName: "dos.pdf",
    templateId: "b",
    revision: "2",
  },
  {
    id: "3",
    name: "Missing template",
    active: true,
    templateName: null,
    revision: "1",
  },
] as InvoiceClinic[];
const state = { status: "ready" as const, clinics };
function response(value = 1) {
  return { ok: true, arrayBuffer: async () => new Uint8Array([value]).buffer };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function downloads() {
  return [
    screen.getByRole("button", { name: "Descargar factura PDF" }),
    screen.getByRole("button", { name: "Descargar PDF" }),
  ];
}
async function complete() {
  fireEvent.change(screen.getByLabelText("Número de factura"), {
    target: { value: "0016" },
  });
  fireEvent.change(screen.getByLabelText("Importe bruto"), {
    target: { value: "0,10" },
  });
  await waitFor(() =>
    downloads().forEach((button) => expect(button).toBeEnabled()),
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", mocks.fetch);
  mocks.fetch.mockResolvedValue(response());
  mocks.fill.mockImplementation(async (bytes: Uint8Array) => ({
    ok: true,
    bytes,
    fontSubstitutions: [],
  }));
  vi.stubGlobal(
    "URL",
    Object.assign(URL, {
      createObjectURL: vi.fn(() => "blob:invoice"),
      revokeObjectURL: vi.fn(),
    }),
  );
});
describe("private live invoice integration", () => {
  it("previews incomplete inputs, blanks invalid fields through the engine, permits inactive clinics and shares download rules", async () => {
    const user = userEvent.setup();
    render(<InvoiceForm today="26/11/2026" state={state} />);
    await user.selectOptions(screen.getByLabelText("Clínica"), "2");
    await screen.findByText("PDF 1");
    expect(mocks.fill).toHaveBeenLastCalledWith(new Uint8Array([1]), {
      number: "",
      date: "26/11/2026",
      gross: "",
      withholding: "",
      net: "",
    });
    downloads().forEach((button) => expect(button).toBeDisabled());
    await complete();
    expect(screen.getByLabelText("Número de factura")).toHaveValue("0016");
    expect(screen.getByText("0,02 €")).toBeVisible();
    expect(screen.getByText("0,08 €")).toBeVisible();
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    expect(mocks.fetch.mock.calls[0][1].cache).toBe("no-store");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    await user.click(downloads()[0]);
    expect((click.mock.instances[0] as HTMLAnchorElement).download).toBe(
      "0016 Inactive fixture.pdf",
    );
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:invoice");
    click.mockRestore();
    await user.selectOptions(screen.getByLabelText("Clínica"), "3");
    expect(screen.getByText(/Esta clínica no tiene plantilla/)).toBeVisible();
    expect(screen.queryByText("PDF 1")).toBeNull();
    downloads().forEach((button) => expect(button).toBeDisabled());
  });
  it("rejects delayed A fetch success and error after choosing B", async () => {
    for (const failure of [false, true]) {
      const a = deferred<ReturnType<typeof response>>();
      mocks.fetch
        .mockReset()
        .mockReturnValueOnce(a.promise)
        .mockResolvedValue(response(2));
      const view = render(<InvoiceForm today="26/11/2026" state={state} />);
      fireEvent.change(screen.getByLabelText("Clínica"), {
        target: { value: "1" },
      });
      fireEvent.change(screen.getByLabelText("Clínica"), {
        target: { value: "2" },
      });
      await screen.findByText("PDF 2");
      await act(async () => {
        if (failure) a.reject(new Error("delayed failure"));
        else a.resolve(response(1));
      });
      expect(screen.queryByText("PDF 1")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      expect(screen.getByText("PDF 2")).toBeVisible();
      view.unmount();
    }
  });
  it("uses only the latest partial fields while the private template is loading", async () => {
    const pending = deferred<ReturnType<typeof response>>();
    mocks.fetch.mockReturnValueOnce(pending.promise);
    render(<InvoiceForm today="26/11/2026" state={state} />);
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    const number = screen.getByLabelText("Número de factura");
    fireEvent.change(number, { target: { value: "0016" } });
    fireEvent.change(number, { target: { value: "0000" } });
    fireEvent.change(screen.getByLabelText("Importe bruto"), {
      target: { value: "100" },
    });
    expect(mocks.fetch).toHaveBeenCalledTimes(1);
    await act(async () => pending.resolve(response(2)));
    await screen.findByText("PDF 2");
    expect(mocks.fill).toHaveBeenCalledExactlyOnceWith(new Uint8Array([2]), {
      number: "",
      date: "26/11/2026",
      gross: "100,00 €",
      withholding: "15,00 €",
      net: "85,00 €",
    });
    downloads().forEach((button) => expect(button).toBeDisabled());
  });
  it("discards a ready revision, aborts its replacement on removal and releases listeners", async () => {
    const view = render(<InvoiceForm today="26/11/2026" state={state} />);
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await complete();
    const replacement = deferred<ReturnType<typeof response>>();
    mocks.fetch.mockReturnValueOnce(replacement.promise);
    const revised = { ...clinics[0], revision: clinics[1].revision };
    view.rerender(
      <InvoiceForm
        today="26/11/2026"
        state={{ status: "ready", clinics: [revised] }}
      />,
    );
    expect(screen.queryByText("PDF 1")).toBeNull();
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
    downloads().forEach((button) => expect(button).toBeDisabled());
    const signal = mocks.fetch.mock.lastCall?.[1].signal as AbortSignal;
    fireEvent(window, new Event(invalidateInvoice));
    expect(signal.aborted).toBe(true);
    view.rerender(
      <InvoiceForm
        today="26/11/2026"
        state={{
          status: "ready",
          clinics: [{ ...revised, templateName: null, templateId: undefined }],
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await act(async () => replacement.resolve(response(9)));
    expect(screen.getByText(/Esta clínica no tiene plantilla/)).toBeVisible();
    expect(screen.queryByText(/^PDF /)).toBeNull();
    downloads().forEach((button) => expect(button).toBeDisabled());
    view.unmount();
    fireEvent(window, new Event(invalidateInvoice));
    fireEvent(window, new StorageEvent("storage", { key: dataRevisionKey }));
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    "invalidates bytes synchronously and ignores superseded generation (success=%s)",
    async (success) => {
      render(<InvoiceForm today="26/11/2026" state={state} />);
      fireEvent.change(screen.getByLabelText("Clínica"), {
        target: { value: "1" },
      });
      await screen.findByText("PDF 1");
      await complete();
      const old = deferred<{ ok: boolean; bytes?: Uint8Array }>();
      mocks.fill
        .mockReturnValueOnce(old.promise)
        .mockResolvedValue({ ok: true, bytes: new Uint8Array([3]) });
      fireEvent.change(screen.getByLabelText("Número de factura"), {
        target: { value: "17" },
      });
      downloads().forEach((button) => expect(button).toBeDisabled());
      expect(screen.queryByText("PDF 1")).toBeNull();
      await waitFor(() =>
        expect(mocks.fill).toHaveBeenLastCalledWith(
          expect.anything(),
          expect.objectContaining({ number: "17" }),
        ),
      );
      fireEvent.change(screen.getByLabelText("Número de factura"), {
        target: { value: "18" },
      });
      await screen.findByText("PDF 3");
      await act(async () =>
        old.resolve(
          success ? { ok: true, bytes: new Uint8Array([9]) } : { ok: false },
        ),
      );
      expect(screen.getByText("PDF 3")).toBeVisible();
      downloads().forEach((button) => expect(button).toBeEnabled());
    },
  );
  it.each(["success", "failure"] as const)(
    "keeps repeated inputs pending across a late %s and downloads only the new preview",
    async (lateResult) => {
      render(<InvoiceForm today="26/11/2026" state={state} />);
      fireEvent.change(screen.getByLabelText("Clínica"), {
        target: { value: "1" },
      });
      await screen.findByText("PDF 1");
      await complete();
      const number = screen.getByLabelText("Número de factura");
      const middle = deferred<{ ok: true; bytes: Uint8Array }>();
      const repeated = deferred<{ ok: boolean; bytes?: Uint8Array }>();
      mocks.fill
        .mockReturnValueOnce(middle.promise)
        .mockReturnValueOnce(repeated.promise);
      fireEvent.change(number, { target: { value: "17" } });
      fireEvent.change(number, { target: { value: "0016" } });
      expect(mocks.fill.mock.lastCall?.[1].number).toBe("0016");
      function expectPending() {
        expect(screen.getByText("Preparando PDF…")).toBeVisible();
        for (const button of downloads()) {
          expect(button).toBeDisabled();
          fireEvent.click(button);
        }
        expect(URL.createObjectURL).not.toHaveBeenCalled();
        expect(screen.queryByText(/^PDF /)).toBeNull();
        expect(screen.queryByRole("alert")).toBeNull();
      }
      expectPending();
      await act(async () => {
        if (lateResult === "success")
          middle.resolve({ ok: true, bytes: new Uint8Array([2]) });
        else middle.reject(new Error("late failure"));
      });
      expectPending();
      const fresh = { ok: true, bytes: new Uint8Array([3]) };
      if (lateResult === "failure") {
        await act(async () => repeated.resolve({ ok: false }));
        downloads().forEach((button) => expect(button).toBeDisabled());
        expect(screen.queryByText(/^PDF /)).toBeNull();
        mocks.fill.mockResolvedValueOnce(fresh);
        fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
      } else {
        await act(async () => repeated.resolve(fresh));
      }
      await screen.findByText("PDF 3");
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => {});
      try {
        for (const button of downloads()) {
          expect(button).toBeEnabled();
          fireEvent.click(button);
        }
        expect(click).toHaveBeenCalledTimes(2);
        expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
        for (const [blob] of vi.mocked(URL.createObjectURL).mock.calls) {
          expect(new Uint8Array(await (blob as Blob).arrayBuffer())).toEqual(
            fresh.bytes,
          );
        }
      } finally {
        click.mockRestore();
      }
    },
  );
  it("aborts private fetch and ignores pending generation on unmount", async () => {
    const pending = deferred<{ ok: true; bytes: Uint8Array }>();
    mocks.fill.mockReturnValueOnce(pending.promise);
    const view = render(<InvoiceForm today="26/11/2026" state={state} />);
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await waitFor(() => expect(mocks.fill).toHaveBeenCalled());
    const signal = mocks.fetch.mock.lastCall?.[1].signal as AbortSignal;
    view.unmount();
    expect(signal.aborted).toBe(true);
    await act(async () =>
      pending.resolve({ ok: true, bytes: new Uint8Array([8]) }),
    );
    render(<InvoiceForm today="26/11/2026" state={state} />);
    expect(screen.queryByText("PDF 8")).toBeNull();
    downloads().forEach((button) => expect(button).toBeDisabled());
  });
  it.each(["fetch", "generation", "render"])(
    "retains inputs and retries after %s failure",
    async (failure) => {
      render(<InvoiceForm today="26/11/2026" state={state} />);
      if (failure === "fetch")
        mocks.fetch.mockRejectedValueOnce(new Error("offline"));
      if (failure === "generation")
        mocks.fill.mockResolvedValueOnce({
          ok: false,
          error: { reason: "missing-fields" },
        });
      fireEvent.change(screen.getByLabelText("Número de factura"), {
        target: { value: "16" },
      });
      fireEvent.change(screen.getByLabelText("Clínica"), {
        target: { value: "1" },
      });
      if (failure === "render") {
        await screen.findByText("PDF 1");
        await complete();
        fireEvent.click(screen.getByText("Simulate renderer failure"));
      }
      await screen.findByRole("button", { name: "Reintentar" });
      downloads().forEach((button) => expect(button).toBeDisabled());
      expect(screen.getByLabelText("Número de factura")).toHaveValue(
        failure === "render" ? "0016" : "16",
      );
      fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
      await screen.findByText("PDF 1");
      if (failure === "render")
        downloads().forEach((button) => expect(button).toBeEnabled());
    },
  );
  it("does not wait for a viewer callback before enabling a matching complete download", async () => {
    render(<InvoiceForm today="26/11/2026" state={state} />);
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await complete();
    downloads().forEach((button) => expect(button).toBeEnabled());
  });
  it("clears selection and bytes on other-session template changes, retaining raw inputs", async () => {
    // Reproduce the shell replacing the draft context during this same event.
    const store = new DraftStore();
    const form = () => (
      <ContinuityDrafts value={{ store, scope: "/invoices" }}>
        <InvoiceForm today="26/11/2026" state={state} />
      </ContinuityDrafts>
    );
    window.addEventListener(
      "storage",
      () => flushSync(() => view.rerender(form())),
      { capture: true, once: true },
    );
    const whenRefreshStarts = vi.fn(() =>
      downloads().every((button) => button.hasAttribute("disabled")),
    );
    window.history.replaceState({}, "", "/invoices");
    const queue = createDataRefresh(() => true, whenRefreshStarts);
    const stop = queue.start(() => {});
    const view = render(form());
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await complete();
    localStorage.setItem(
      dataRevisionKey,
      JSON.stringify({ generation: "another-session", revision: "2" }),
    );
    fireEvent(window, new StorageEvent("storage", { key: dataRevisionKey }));
    stop();
    localStorage.removeItem(dataRevisionKey);
    expect(whenRefreshStarts).toHaveReturnedWith(true);
    expect(screen.getByLabelText("Clínica")).toHaveValue("");
    expect(screen.queryByText("PDF 1")).toBeNull();
    expect(screen.getByLabelText("Número de factura")).toHaveValue("0016");
    downloads().forEach((button) => expect(button).toBeDisabled());
    expect(whenRefreshStarts).toHaveBeenCalledTimes(1);
    expect(mocks.refresh).not.toHaveBeenCalled();
  });
  it("restores only raw drafts and refetches the current template revision", async () => {
    const store = new DraftStore();
    const view = render(
      <ContinuityDrafts value={{ store, scope: "/invoices" }}>
        <InvoiceForm today="26/11/2026" state={state} />
      </ContinuityDrafts>,
    );
    fireEvent.change(screen.getByLabelText("Clínica"), {
      target: { value: "1" },
    });
    await complete();
    view.unmount();
    const updated = {
      status: "ready" as const,
      clinics: [
        { ...clinics[0], templateId: "new", revision: "3" },
      ] as InvoiceClinic[],
    };
    const pending = deferred<ReturnType<typeof response>>();
    mocks.fetch.mockReturnValueOnce(pending.promise);
    render(
      <ContinuityDrafts value={{ store, scope: "/invoices" }}>
        <InvoiceForm today="26/11/2026" state={updated} dataVersion="new" />
      </ContinuityDrafts>,
    );
    expect(screen.getByLabelText("Número de factura")).toHaveValue("0016");
    downloads().forEach((button) => expect(button).toBeDisabled());
    expect(screen.queryByText("PDF 1")).toBeNull();
    await act(async () => pending.resolve(response(4)));
    await screen.findByText("PDF 4");
    expect(mocks.fetch.mock.lastCall?.[0]).toBe("/api/clinic-templates/1/new");
    expect(screen.getByLabelText("Importe bruto")).toHaveValue("0,10");
  });
  it.each(["loading", "failure"] as const)(
    "handles clinic %s without bytes",
    (status) => {
      render(<InvoiceForm today="26/11/2026" state={{ status }} />);
      expect(screen.getByLabelText("Clínica")).toBeDisabled();
      downloads().forEach((button) => expect(button).toBeDisabled());
    },
  );
  it("links the empty owner list to Clinics", () => {
    render(
      <InvoiceForm
        today="26/11/2026"
        state={{ status: "ready", clinics: [] }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Crear una clínica" }),
    ).toHaveAttribute("href", "/clinics");
  });
  it("pads only filenames and preserves accents, casing and compatible spaces", () => {
    expect(invoiceFilename("16", "Clínica  Ángela / Centro: Norte")).toBe(
      "0016 Clínica  Ángela _ Centro_ Norte.pdf",
    );
  });
});
