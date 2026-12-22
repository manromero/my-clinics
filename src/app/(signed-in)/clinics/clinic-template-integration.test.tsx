import { clinicId, revision, savedTemplateId } from "@/testing/identifiers";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import { ClinicForm } from "./clinic-form";
import { saveClinicTemplate, cancelTemplateAttempt } from "./template-save";

vi.mock("./template-save", () => ({
  saveClinicTemplate: vi.fn(),
  cancelTemplateAttempt: vi.fn(),
}));
mockDialog();

beforeEach(() => {
  vi.resetAllMocks();
});
function form() {
  const onSaved = vi.fn(),
    onCancel = vi.fn();
  render(
    <ClinicForm
      ownerId="owner"
      clinic={{
        id: clinicId("1"),
        name: "Synthetic",
        percentageBasisPoints: 2500,
        active: true,
        revision: revision("2"),
        template: { id: savedTemplateId, name: "saved.pdf" },
      }}
      onSaved={onSaved}
      onCancel={onCancel}
    />,
  );
  return { onSaved, onCancel };
}
it("reports cleanup failure as saved, keeps scoped retry available, and completes on retry", async () => {
  const user = userEvent.setup();
  vi.mocked(saveClinicTemplate)
    .mockImplementationOnce(async (_data, _intent, _clinic, attempts) => {
      attempts.set({ phase: "cleanup", id: "request", next: "close" });
      return { status: "retained" };
    })
    .mockResolvedValueOnce({ status: "saved" });
  const { onSaved } = form();
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(
    await screen.findByText(/La clínica y su plantilla están guardadas/),
  ).toBeVisible();
  expect(screen.queryByText("No se pudo guardar")).not.toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
});
it("retains failed Save values and shows the actionable server error", async () => {
  const user = userEvent.setup();
  vi.mocked(saveClinicTemplate).mockResolvedValue({
    status: "failed",
    message: "Otra sesión ha cambiado esta clínica.",
  });
  const { onSaved } = form();
  const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
  await user.clear(name);
  await user.type(name, "Retained retry");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(
    await screen.findByText("Otra sesión ha cambiado esta clínica."),
  ).toBeVisible();
  expect(name).toHaveValue("Retained retry");
  expect(onSaved).not.toHaveBeenCalled();
});
it("resolves Cancel after an uncertain successful Save as saved", async () => {
  const user = userEvent.setup();
  vi.mocked(cancelTemplateAttempt).mockResolvedValue({
    status: "saved",
  });
  const { onSaved, onCancel } = form();
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(onCancel).not.toHaveBeenCalled();
});

it("prevents a second submit or a file drop during a pending save", async () => {
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof saveClinicTemplate>>>();
  vi.mocked(saveClinicTemplate).mockReturnValueOnce(pending.promise);
  const { onSaved } = form();
  const editor = screen.getByRole("form");
  fireEvent.submit(editor);
  fireEvent.submit(editor);
  const input = screen.getByLabelText("Plantilla de factura (PDF)");
  expect(input).toBeDisabled();
  fireEvent.drop(input, {
    dataTransfer: { files: [new File(["bad"], "corrupt.pdf")] },
  });
  expect(screen.getByText("Guardado: saved.pdf")).toBeVisible();
  expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
  expect(saveClinicTemplate).toHaveBeenCalledOnce();
  pending.resolve({ status: "saved" });
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
});
