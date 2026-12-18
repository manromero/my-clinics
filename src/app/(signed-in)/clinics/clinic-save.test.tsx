import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import type { TemplateSaveInput } from "@/lib/templates/infrastructure";
import { ClinicCreation } from "./clinic-creation";
import { ClinicList } from "./clinic-list";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/session", () => ({
  requireSupabaseActionSession: async () => ({ client: {} }),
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

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
});

it.each(["create", "edit"])(
  "recovers a lost %s reply through the same clinic save request without committing twice",
  async (operation) => {
    const user = userEvent.setup();
    const editing = operation === "edit";
    const clinic = {
      id: "9007199254740993",
      name: "Centro",
      active: true,
      percentage: 20,
      revision: "4",
      template: { id: "original", name: "original.pdf" },
    };
    server.begin.mockImplementation(
      async ({ requestId }: TemplateSaveInput) => ({
        requestId,
        state: "ready",
        outcome: null,
        uploadPath: null,
        uploadGrant: null,
      }),
    );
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
