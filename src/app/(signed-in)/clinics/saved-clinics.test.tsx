import { clinicId, revision } from "@/testing/identifiers";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRouter } from "next/navigation";
import { afterEach, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import type { Clinic } from "@/lib/clinics/clinic";
import { deleteClinic } from "./delete-clinic";
import { listClinics } from "@/lib/clinics/list-clinics";
import { SavedClinics } from "./saved-clinics";
import { saveClinicTemplate } from "./template-save";

vi.mock("next/navigation", () => ({ useRouter: vi.fn() }));
vi.mock("@/lib/clinics/list-clinics", () => ({ listClinics: vi.fn() }));
vi.mock("./delete-clinic", () => ({ deleteClinic: vi.fn() }));
vi.mock("./template-save", () => ({
  saveClinicTemplate: vi.fn(),
  cancelTemplateAttempt: async () => ({
    status: "cancelled",
  }),
}));

mockDialog();

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

const clinic: Clinic = {
  id: clinicId("1"),
  revision: revision("1"),
  name: "Clínica Sintética",
  percentageBasisPoints: 3000,
  active: true,
};
const ownerId = "verified-owner";

function prepareClinicList() {
  const refresh = vi.fn();
  vi.mocked(useRouter).mockReturnValue({
    bfcacheId: "clinics-test",
    back: vi.fn(),
    forward: vi.fn(),
    refresh,
    push: vi.fn(),
    replace: vi.fn(),
    prefetch: vi.fn(),
  });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  vi.mocked(listClinics).mockResolvedValue({ ok: true, data: [clinic] });
  return refresh;
}

function savedClinics() {
  return SavedClinics({ ownerId });
}

it("confirms an edit when the post-save list read fails and keeps confirmation through retry", async () => {
  const refresh = prepareClinicList();
  const update =
    Promise.withResolvers<Awaited<ReturnType<typeof saveClinicTemplate>>>();
  vi.mocked(saveClinicTemplate).mockReturnValue(update.promise);

  const user = userEvent.setup();
  const { rerender } = render(await savedClinics());
  await user.click(
    screen.getByRole("button", { name: `Editar ${clinic.name}` }),
  );
  await user.click(screen.getByRole("button", { name: "Guardar" }));

  // The action's refreshed server tree can arrive before its result.
  vi.mocked(listClinics).mockResolvedValue({
    ok: false,
    reason: "unavailable",
  });
  rerender(await savedClinics());
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(screen.queryByText("Cambios guardados")).toBeNull();

  await act(async () => update.resolve({ status: "saved" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Cambios guardados")).toBeVisible();
  expect(screen.getByText("No se pudieron cargar las clínicas")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(refresh).toHaveBeenCalledOnce();
  vi.mocked(listClinics).mockResolvedValue({
    ok: true,
    data: [{ ...clinic, name: "Clínica Actualizada" }],
  });
  rerender(await savedClinics());

  expect(screen.getByText("Cambios guardados")).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Editar Clínica Actualizada" }),
  ).toBeVisible();
  expect(screen.queryByText("No se pudieron cargar las clínicas")).toBeNull();
});

it("cancels without deleting, then preserves the last clinic after a failed deletion and retries", async () => {
  prepareClinicList();
  const deletion =
    Promise.withResolvers<Awaited<ReturnType<typeof deleteClinic>>>();
  vi.mocked(deleteClinic)
    .mockReturnValueOnce(deletion.promise)
    .mockResolvedValueOnce("deleted");
  const user = userEvent.setup();
  const { rerender } = render(await savedClinics());
  await user.click(
    screen.getByRole("button", { name: `Editar ${clinic.name}` }),
  );
  const deleteButton = () =>
    screen.getByRole("button", { name: "Eliminar clínica" });
  await user.click(deleteButton());
  expect(
    screen.getByRole("dialog", { name: "Eliminar clínica" }),
  ).toHaveTextContent(clinic.name);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(screen.getByRole("dialog", { name: "Editar clínica" })).toBeVisible();
  expect(deleteClinic).not.toHaveBeenCalled();
  expect(deleteButton()).toHaveFocus();

  await user.click(deleteButton());
  await user.click(deleteButton());
  expect(screen.getByRole("button", { name: "Eliminando…" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Eliminando…" }));
  expect(deleteClinic).toHaveBeenCalledExactlyOnceWith(
    clinic.id,
    ownerId,
    undefined,
  );

  await act(async () => deletion.resolve("failed"));
  expect(screen.getByText(/para reintentar/)).toBeVisible();
  expect(screen.getByRole("heading", { name: clinic.name })).toBeVisible();
  await user.click(deleteButton());
  vi.mocked(listClinics).mockResolvedValue({ ok: true, data: [] });
  rerender(await savedClinics());

  expect(deleteClinic).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.getByRole("group", { name: "Clínica eliminada" }),
  ).toHaveFocus();
  expect(screen.getByText("Aún no hay clínicas")).toBeVisible();
});

it("returns to the current edit draft and allows deactivation when activity blocks deletion", async () => {
  prepareClinicList();
  vi.mocked(deleteClinic).mockResolvedValue("linked-activity");
  const user = userEvent.setup();
  render(await savedClinics());
  await user.click(
    screen.getByRole("button", { name: `Editar ${clinic.name}` }),
  );
  await user.type(
    screen.getByRole("textbox", { name: "Nombre de la clínica" }),
    " revisada",
  );
  await user.click(screen.getByRole("button", { name: "Eliminar clínica" }));
  await user.click(screen.getByRole("button", { name: "Eliminar clínica" }));

  expect(
    screen.getByText(/tiene actividad registrada y no se puede eliminar/),
  ).toBeVisible();
  expect(
    screen.getByRole("textbox", { name: "Nombre de la clínica" }),
  ).toHaveValue(`${clinic.name} revisada`);
  expect(screen.getByText(/tiene actividad registrada/)).toHaveFocus();
  expect(screen.getByRole("radio", { name: "Inactiva" })).toBeEnabled();
  expect(screen.queryByRole("button", { name: "Eliminar clínica" })).toBeNull();
});
