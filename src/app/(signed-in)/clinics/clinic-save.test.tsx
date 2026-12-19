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
  requireSupabaseActionSession: vi.fn(async () => ({ client: {} })),
}));
const server = vi.hoisted(() => ({
  begin: vi.fn(),
  validate: vi.fn(),
  outcome: vi.fn(),
  commit: vi.fn(),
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
        <ClinicCreation />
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
    expect(revalidatePath).toHaveBeenCalledWith("/clinics");
  },
);
