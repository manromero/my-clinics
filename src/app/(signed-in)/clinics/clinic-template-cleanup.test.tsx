import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ClinicForm } from "./clinic-form";
import { beginClinicSave, finishClinicSave } from "./template-actions";

// Keep the real form and save helper together. Mock only their server boundary.
vi.mock("./template-actions", () => ({
  beginClinicSave: vi.fn(),
  finishClinicSave: vi.fn(),
  cancelClinicSave: vi.fn(),
}));
beforeEach(() => {
  vi.resetAllMocks();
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
      state: "ready",
      outcome: null,
      uploadPath: null,
      uploadGrant: null,
    },
  }));
});
afterEach(() => cleanup());

it.each(["success", "failure", "lost-response"])(
  "retries recorded cleanup from disabled form controls: %s",
  async (mode) => {
    const user = userEvent.setup(),
      onSaved = vi.fn();
    vi.mocked(finishClinicSave).mockResolvedValueOnce({
      status: "saved",
      cleanupPending: true,
    });
    if (mode === "failure")
      vi.mocked(finishClinicSave).mockResolvedValueOnce({
        status: "failed",
        message: "cleanup unavailable",
        reset: false,
      });
    else if (mode === "lost-response")
      vi.mocked(finishClinicSave).mockRejectedValueOnce(
        new Error("lost cleanup response"),
      );
    vi.mocked(finishClinicSave).mockResolvedValue({
      status: "saved",
      cleanupPending: false,
    });
    render(
      <ClinicForm
        templatePersistence
        clinic={{
          id: "1",
          name: "Saved clinic",
          percentage: 25,
          active: true,
          revision: "2",
          template: { id: "old-template", name: "saved.pdf" },
        }}
        save={vi.fn()}
        onCancel={vi.fn()}
        onSaved={onSaved}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(
      await screen.findByText(/La clínica y su plantilla están guardadas/),
    ).toBeVisible();
    const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
    expect(name).toBeDisabled();
    // This is the browser behavior that exposed B1: committed inputs are omitted.
    expect(new FormData(name.closest("form")!).get("name")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    if (mode !== "success") {
      await waitFor(() => expect(finishClinicSave).toHaveBeenCalledTimes(2));
      expect(
        await screen.findByText(/La clínica y su plantilla están guardadas/),
      ).toBeVisible();
      expect(name).toBeDisabled();
      expect(screen.queryByText("No se pudo guardar")).not.toBeInTheDocument();
      expect(
        screen.queryByText("Introduce el nombre de la clínica."),
      ).not.toBeInTheDocument();
      expect(onSaved).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Guardar" }));
    }
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(beginClinicSave).toHaveBeenCalledTimes(1);
    const requestId = vi.mocked(beginClinicSave).mock.calls[0][0].requestId;
    for (const [id] of vi.mocked(finishClinicSave).mock.calls)
      expect(id).toBe(requestId);
  },
);
