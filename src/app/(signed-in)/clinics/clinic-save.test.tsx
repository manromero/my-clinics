import { webcrypto } from "node:crypto";
import { templateFixture } from "@/testing/pdf-fixtures";
import { TemplateError } from "@/lib/templates/infrastructure";
import { clinicId, revision, savedTemplateId } from "@/testing/identifiers";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import { dataSession } from "@/testing/data-session";
import { requireSupabaseActionSession } from "@/lib/supabase/session";
import { revalidatePath } from "next/cache";
import type { TemplateSaveInput } from "@/lib/templates/infrastructure";
import { ClinicCreation } from "./clinic-creation";
import { ClinicList } from "./clinic-list";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/session", () => ({
  requireSupabaseActionSession: vi.fn(async () => ({
    client: {},
    user: { id: "owner" },
  })),
}));
const server = vi.hoisted(() => ({
  begin: vi.fn(),
  validate: vi.fn(),
  outcome: vi.fn(),
  commit: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock("@/lib/templates/server", () => ({
  createTemplateServer: () => server,
}));

const clinic = {
  id: clinicId("9007199254740993"),
  name: "Centro",
  active: true,
  percentageBasisPoints: 2000,
  revision: revision("4"),
  template: { id: savedTemplateId, name: "original.pdf" },
};

mockDialog();

beforeEach(() => {
  vi.resetAllMocks();
  server.cancel.mockResolvedValue({ outcome: null, cleanupPending: false });
  server.begin.mockImplementation(async ({ requestId }: TemplateSaveInput) => ({
    requestId,
    state: "ready",
    outcome: null,
    uploadPath: null,
    uploadGrant: null,
  }));
});

it("returns to the edit draft when a retried deletion conflicts with saved activity", async ({
  onTestFinished,
}) => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ message: "private outage" }, { status: 503 }),
    )
    .mockResolvedValueOnce(
      Response.json(
        {
          code: "23503",
          message: "Clinic has saved activity",
          details: "private reference",
        },
        { status: 409 },
      ),
    );
  vi.mocked(requireSupabaseActionSession).mockResolvedValue(
    dataSession(fetch, "owner"),
  );
  const user = userEvent.setup();
  render(<ClinicList clinics={[clinic]} ownerId="owner" />);
  await user.click(screen.getByRole("button", { name: "Editar Centro" }));
  await user.type(screen.getByLabelText("Nombre de la clínica"), " Norte");
  const remove = () =>
    user.click(screen.getByRole("button", { name: "Eliminar clínica" }));
  await remove();
  await remove();
  expect(await screen.findByText(/para reintentar/)).toBeVisible();
  expect(document.body).not.toHaveTextContent("private outage");
  await remove();
  expect(
    await screen.findByText(
      /tiene actividad registrada y no se puede eliminar/,
    ),
  ).toBeVisible();
  expect(screen.getByLabelText("Nombre de la clínica")).toHaveValue(
    "Centro Norte",
  );
  expect(document.body).not.toHaveTextContent(
    /private reference|23503|Clinic has saved activity/,
  );
  expect(requireSupabaseActionSession).toHaveBeenCalledTimes(2);
  expect(revalidatePath).not.toHaveBeenCalled();
});

it("keeps the saved template when discarding a rejected replacement and saving a rename", async () => {
  const user = userEvent.setup();
  server.commit.mockResolvedValue({
    clinicId: clinic.id,
    revision: revision("5"),
    templateId: clinic.template.id,
    cleanupPending: false,
  });
  render(<ClinicList clinics={[clinic]} ownerId="owner" />);
  await user.click(screen.getByRole("button", { name: "Editar Centro" }));
  const name = screen.getByLabelText("Nombre de la clínica");
  await user.type(name, " Norte");
  const input = screen.getByLabelText("Plantilla de factura (PDF)");
  const file = new File(["corrupt"], "bad.pdf", { type: "application/pdf" });
  await user.upload(input, file);
  expect(await screen.findByText(/No se puede leer/)).toBeVisible();
  expect(screen.getByText("Guardado: original.pdf")).toBeVisible();
  const save = screen.getByRole("button", { name: "Guardar" });
  await user.click(save);
  expect(server.begin).not.toHaveBeenCalled();
  const dismiss = () =>
    user.click(
      screen.getByRole("button", { name: "Descartar archivo rechazado" }),
    );
  await dismiss();
  expect(input).toHaveFocus();
  expect(screen.queryByText(/No se puede leer/)).toBeNull();
  await user.upload(input, file);
  expect(await screen.findByText(/No se puede leer/)).toBeVisible();
  await dismiss();
  expect(name).toHaveValue("Centro Norte");
  expect(screen.getByText("Guardado: original.pdf")).toBeVisible();
  await user.click(save);
  expect(await screen.findByText("Cambios guardados")).toBeVisible();
  expect(server.begin).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      clinicId: clinic.id,
      revision: clinic.revision,
      name: "Centro Norte",
      mode: "keep",
      filename: undefined,
      bytes: undefined,
      sha256: undefined,
    }),
  );
  expect(server.commit).toHaveBeenCalledExactlyOnceWith(
    server.begin.mock.calls[0][0].requestId,
  );
});

it("cancels a rejected replacement without starting a save", async () => {
  const user = userEvent.setup();
  render(<ClinicList clinics={[clinic]} ownerId="owner" />);
  const edit = screen.getByRole("button", { name: "Editar Centro" });
  await user.click(edit);
  await user.upload(
    screen.getByLabelText("Plantilla de factura (PDF)"),
    new File(["bad"], "bad.pdf"),
  );
  await screen.findByText(/No se puede leer/);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(edit);
  expect(screen.queryByText(/No se puede leer/)).toBeNull();
  expect(screen.getByText("Guardado: original.pdf")).toBeVisible();
  expect(server.begin).not.toHaveBeenCalled();
});

it.each(["create", "edit"])(
  "recovers a lost %s reply through the same clinic save request without committing twice",
  async (operation) => {
    const user = userEvent.setup();
    const editing = operation === "edit";
    server.outcome.mockResolvedValueOnce(null).mockResolvedValueOnce({
      clinicId: clinic.id,
      revision: editing ? "5" : "1",
      templateId: editing ? clinic.template.id : null,
      cleanupPending: false,
    });
    server.commit.mockRejectedValueOnce(new Error("lost reply"));

    render(
      editing ? (
        <ClinicList clinics={[clinic]} ownerId="owner" />
      ) : (
        <ClinicCreation ownerId="owner" />
      ),
    );
    await user.click(
      screen.getByRole("button", {
        name: editing ? "Editar Centro" : "Nueva clínica",
      }),
    );
    const name = screen.getByRole("textbox", { name: "Nombre de la clínica" });
    await user.clear(name);
    await user.type(name, "Centro Norte");
    if (!editing) {
      await user.type(
        screen.getByRole("textbox", { name: "Porcentaje por defecto" }),
        "20",
      );
    }
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("No se pudo guardar")).toBeVisible();
    expect(name).toHaveValue("Centro Norte");
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(server.begin).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        name: "Centro Norte",
        percentage: 20,
        active: true,
        clinicId: editing ? clinic.id : null,
        revision: editing ? "4" : null,
        mode: "keep",
        requestId: expect.any(String),
      }),
    );
    const { requestId } = server.begin.mock.calls[0][0];
    expect(server.commit).toHaveBeenCalledExactlyOnceWith(requestId);

    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(
      await screen.findByText(
        editing ? "Cambios guardados" : "Clínica guardada",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(server.outcome.mock.calls).toEqual([[requestId], [requestId]]);
    expect(server.begin).toHaveBeenCalledOnce();
    expect(server.commit).toHaveBeenCalledOnce();
    for (const route of ["/clinics", "/invoices", "/activity", "/summary"])
      expect(revalidatePath).toHaveBeenCalledWith(route);
  },
);

it.each(["create", "edit"])(
  "keeps the %s draft on a normalized name conflict and retries after a correction",
  async (operation) => {
    const editing = operation === "edit";
    const user = userEvent.setup();
    server.commit
      .mockRejectedValueOnce(new TemplateError("23505"))
      .mockResolvedValueOnce({
        clinicId: clinic.id,
        revision: "5",
        templateId: null,
        cleanupPending: false,
      });
    render(
      editing ? (
        <ClinicList clinics={[clinic]} ownerId="owner" />
      ) : (
        <ClinicCreation ownerId="owner" />
      ),
    );
    await user.click(
      screen.getByRole("button", {
        name: editing ? "Editar Centro" : "Nueva clínica",
      }),
    );
    const name = screen.getByLabelText("Nombre de la clínica");
    await user.clear(name);
    await user.type(name, "   cEnTrO   ");
    if (!editing)
      await user.type(screen.getByLabelText("Porcentaje por defecto"), "20");
    const save = screen.getByRole("button", { name: "Guardar" });
    await user.click(save);
    expect(
      await screen.findByText("Ya existe una clínica con ese nombre."),
    ).toBeVisible();
    expect(server.begin.mock.calls[0][0].name).toBe("cEnTrO");
    expect(revalidatePath).not.toHaveBeenCalled();
    expect(name).toHaveValue("   cEnTrO   ");
    await user.clear(name);
    await user.type(name, "Centro Norte");
    await user.click(save);
    expect(
      await screen.findByText(
        editing ? "Cambios guardados" : "Clínica guardada",
      ),
    ).toBeVisible();
    expect(server.begin.mock.calls[1][0].requestId).not.toBe(
      server.begin.mock.calls[0][0].requestId,
    );
  },
);
it.for(["create", "edit", "remove"])(
  "uses the same atomic form path to %s a PDF",
  async (operation, { onTestFinished }) => {
    const user = userEvent.setup();
    const creating = operation === "create";
    const replace = operation !== "remove";
    vi.stubGlobal("crypto", webcrypto);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://myclinics.example");
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "sb_publishable_fixture",
    );
    const upload = vi
      .fn()
      .mockResolvedValue(Response.json({ Key: "owned/test.pdf" }));
    vi.stubGlobal("fetch", upload);
    onTestFinished(() => {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    });
    server.begin.mockImplementation(async ({ requestId }) => ({
      requestId,
      uploadPath: replace ? "owned/test.pdf" : null,
      uploadGrant: replace ? { token: "file-only" } : null,
    }));
    server.commit.mockImplementation(async (requestId) => ({
      clinicId: clinic.id,
      revision: "5",
      templateId: replace ? requestId : null,
      cleanupPending: false,
    }));
    render(
      creating ? (
        <ClinicCreation ownerId="owner" />
      ) : (
        <ClinicList clinics={[clinic]} ownerId="owner" />
      ),
    );
    await user.click(
      screen.getByRole("button", {
        name: creating ? "Nueva clínica" : "Editar Centro",
      }),
    );
    if (creating) {
      await user.type(
        screen.getByLabelText("Nombre de la clínica"),
        "Centro Norte",
      );
      await user.type(screen.getByLabelText("Porcentaje por defecto"), "25");
    }
    if (replace) {
      const bytes = await templateFixture();
      const file = new File([new Uint8Array(bytes)], "replacement.pdf", {
        type: "application/pdf",
      });
      Object.defineProperty(file, "arrayBuffer", {
        value: async () => bytes.slice().buffer,
      });
      await user.upload(
        screen.getByLabelText("Plantilla de factura (PDF)"),
        file,
      );
      await screen.findByText(/Plantilla validada/);
    } else
      await user.click(screen.getByRole("button", { name: /Quitar archivo/ }));
    expect(upload).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(
      await screen.findByText(
        creating ? "Clínica guardada" : "Cambios guardados",
      ),
    ).toBeVisible();
    const input = server.begin.mock.calls[0][0];
    expect(input).toMatchObject({
      clinicId: creating ? null : clinic.id,
      revision: creating ? null : clinic.revision,
      mode: replace ? "replace" : "remove",
    });
    expect(upload).toHaveBeenCalledTimes(replace ? 1 : 0);
    expect(server.validate).toHaveBeenCalledExactlyOnceWith(input.requestId);
    expect(server.commit).toHaveBeenCalledExactlyOnceWith(input.requestId);
    for (const route of ["/clinics", "/invoices", "/activity", "/summary"])
      expect(revalidatePath).toHaveBeenCalledWith(route);
  },
);
