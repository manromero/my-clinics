import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { webcrypto } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { templateFixture } from "@/lib/templates/pdf-fixtures";
import { ClinicForm } from "./clinic-form";
import {
  beginClinicSave,
  finishClinicSave,
  cancelClinicSave,
} from "./template-actions";
import {
  ContinuityDrafts,
  type DraftStore,
} from "../_components/continuity-drafts";

const upload = vi.hoisted(() => vi.fn());
vi.mock("./template-actions", () => ({
  beginClinicSave: vi.fn(),
  finishClinicSave: vi.fn(),
  cancelClinicSave: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    storage: { from: () => ({ uploadToSignedUrl: upload }) },
  }),
}));
beforeEach(() => {
  vi.resetAllMocks();
  upload.mockResolvedValue({ error: null });
  Object.defineProperty(crypto, "subtle", {
    configurable: true,
    value: webcrypto.subtle,
  });
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value() {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value() {
      this.removeAttribute("open");
    },
  });
  vi.mocked(beginClinicSave).mockImplementation(async (input) => ({
    status: "ready",
    reservation: {
      requestId: input.requestId,
      state: "pending",
      outcome: null,
      uploadPath: `owner/${input.requestId}.pdf`,
      uploadGrant:
        input.mode === "replace"
          ? {
              token: "file-only",
              expiresAt: 9999999999,
              transport: "signed-standard",
            }
          : null,
    },
  }));
});
afterEach(() => cleanup());
async function pdf(name: string) {
  const bytes = await templateFixture(),
    file = new File([bytes as BlobPart], name, { type: "application/pdf" });
  Object.defineProperty(file, "arrayBuffer", {
    value: async () => bytes.slice().buffer,
  });
  return file;
}

it.each([
  { create: false, newFile: false, discover: "save" },
  { create: false, newFile: true, discover: "cancel" },
  { create: true, newFile: true, discover: "save" },
  { create: true, newFile: false, discover: "cancel" },
])(
  "retains and explicitly saves the newer draft after recovery: %j",
  async (scenario) => {
    const user = userEvent.setup(),
      store: DraftStore = new Map(),
      onSaved = vi.fn(),
      onCancel = vi.fn();
    const firstFile = await pdf("submitted.pdf"),
      newFile = await pdf("newer.pdf");
    const targetId = scenario.create ? "101" : "1",
      committedRevision = scenario.create ? "1" : "3";
    let firstId = "",
      firstResponse = true,
      cleanupCalls = 0;
    const saved = (pending: boolean) => ({
      status: "saved" as const,
      cleanupPending: pending,
      target: {
        id: targetId,
        revision: committedRevision,
        templateId: firstId,
      },
    });
    vi.mocked(finishClinicSave).mockImplementation(async (id) => {
      if (!firstId) firstId = id;
      if (id !== firstId) {
        const latest = vi.mocked(beginClinicSave).mock.calls.at(-1)![0];
        return {
          status: "saved",
          cleanupPending: false,
          target: {
            id: targetId,
            revision: String(Number(committedRevision) + 1),
            templateId: latest.mode === "replace" ? id : firstId,
          },
        };
      }
      if (firstResponse) {
        firstResponse = false;
        throw new Error("committed Save reply lost");
      }
      cleanupCalls++;
      if (cleanupCalls === 1)
        return {
          status: "failed",
          message: "cleanup unavailable",
          reset: false,
        };
      if (cleanupCalls === 2) throw new Error("cleanup reply lost");
      return saved(false);
    });
    vi.mocked(cancelClinicSave).mockImplementation(async (id) => {
      firstId = id;
      return saved(true);
    });
    const ui = (visible = true) => (
      <ContinuityDrafts.Provider value={{ store, scope: "recovery-owner" }}>
        {visible && (
          <ClinicForm
            templatePersistence
            clinic={
              scenario.create
                ? undefined
                : {
                    id: "1",
                    name: "Initial clinic",
                    percentage: 25,
                    active: true,
                    revision: "2",
                    template: { id: "old", name: "old.pdf" },
                  }
            }
            save={vi.fn()}
            onSaved={onSaved}
            onCancel={onCancel}
          />
        )}
      </ContinuityDrafts.Provider>
    );
    const view = render(ui());
    if (scenario.create) {
      await user.type(
        screen.getByRole("textbox", { name: /Nombre de la clínica/ }),
        "Initial clinic",
      );
      await user.type(
        screen.getByRole("textbox", { name: /Porcentaje por defecto/ }),
        "25",
      );
    }
    await user.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      firstFile,
    );
    await screen.findByText("Plantilla validada. Cambio pendiente de Guardar.");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await screen.findByText("No se pudo guardar");
    const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
    await user.clear(name);
    await user.type(name, "Newer draft");
    if (scenario.newFile) {
      await user.upload(
        document.querySelector('input[type="file"]') as HTMLInputElement,
        newFile,
      );
      await screen.findByText(
        "Plantilla validada. Cambio pendiente de Guardar.",
      );
    }
    await user.click(
      screen.getByRole("button", {
        name: scenario.discover === "save" ? "Guardar" : "Cancelar",
      }),
    );
    await screen.findByText(
      /Los cambios actuales y cualquier PDF nuevo siguen sin guardar/,
    );
    expect(name).toHaveValue("Newer draft");
    expect(name).toBeDisabled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(upload).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(cleanupCalls).toBe(1));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(cleanupCalls).toBe(2));
    expect(onSaved).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
    view.rerender(ui(false));
    view.rerender(ui());
    const restored = screen.getByRole("textbox", {
      name: /Nombre de la clínica/,
    });
    expect(restored).toHaveValue("Newer draft");
    expect(restored).toBeDisabled();
    if (scenario.newFile)
      expect(screen.getByText("Seleccionado: newer.pdf")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await screen.findByRole("button", { name: "Guardar cambios pendientes" });
    expect(restored).toBeEnabled();
    expect(restored).toHaveValue("Newer draft");
    expect(onSaved).not.toHaveBeenCalled();
    expect(upload).toHaveBeenCalledTimes(1);
    await user.click(
      screen.getByRole("button", { name: "Guardar cambios pendientes" }),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(beginClinicSave).toHaveBeenCalledTimes(2);
    const next = vi.mocked(beginClinicSave).mock.calls[1][0];
    expect(next).toMatchObject({
      clinicId: targetId,
      revision: committedRevision,
      name: "Newer draft",
      active: true,
      mode: scenario.newFile ? "replace" : "keep",
    });
    expect(next.requestId).not.toBe(firstId);
    expect(upload).toHaveBeenCalledTimes(scenario.newFile ? 2 : 1);
    if (scenario.newFile) expect(upload.mock.calls[1][2]).toBe(newFile);
  },
  15000,
);
