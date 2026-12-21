import { clinicId, revision, savedTemplateId } from "@/testing/identifiers";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import { ClinicCreation } from "./clinic-creation";
import { ClinicForm } from "./clinic-form";
import {
  beginClinicSave,
  finishClinicSave,
  cancelClinicSave,
} from "./template-actions";
import { ContinuityDrafts, DraftStore } from "../_components/continuity-drafts";

// Keep the real form and save helper together. Mock only their server boundary.
vi.mock("./template-actions", () => ({
  beginClinicSave: vi.fn(),
  finishClinicSave: vi.fn(),
  cancelClinicSave: vi.fn(),
}));
mockDialog();

beforeEach(() => {
  vi.resetAllMocks();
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

it.each(["success", "failure", "lost-response"])(
  "retries recorded cleanup from disabled form controls: %s",
  async (mode) => {
    const user = userEvent.setup(),
      onSaved = vi.fn();
    vi.mocked(finishClinicSave).mockResolvedValueOnce({
      status: "saved",
      cleanupPending: true,
      target: {
        id: clinicId("101"),
        revision: revision("3"),
        templateId: null,
      },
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
      target: {
        id: clinicId("101"),
        revision: revision("3"),
        templateId: null,
      },
    });
    render(
      <ClinicForm
        ownerId="owner"
        clinic={{
          id: clinicId("1"),
          name: "Saved clinic",
          percentageBasisPoints: 2500,
          active: true,
          revision: revision("2"),
          template: { id: savedTemplateId, name: "saved.pdf" },
        }}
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

function retainedForm(store: DraftStore, onSaved: () => void, visible = true) {
  return (
    <ContinuityDrafts.Provider value={{ store, scope: "clinic-test-session" }}>
      {visible && (
        <ClinicForm
          ownerId="owner"
          clinic={{
            id: clinicId("1"),
            name: "Committed name",
            percentageBasisPoints: 2500,
            active: true,
            revision: revision("2"),
          }}
          onCancel={vi.fn()}
          onSaved={onSaved}
        />
      )}
    </ContinuityDrafts.Provider>
  );
}

it.each(["cancel", "reset-recovery"])(
  "retains the saved outcome discovered through %s across failed retries and Cancel",
  async (discovery) => {
    const user = userEvent.setup(),
      onSaved = vi.fn();
    if (discovery === "cancel")
      vi.mocked(finishClinicSave).mockRejectedValueOnce(
        new Error("successful Save reply lost"),
      );
    else
      vi.mocked(finishClinicSave).mockResolvedValueOnce({
        status: "failed",
        message: "uncertain",
        reset: true,
      });
    vi.mocked(cancelClinicSave).mockResolvedValue({
      status: "saved",
      cleanupPending: true,
      target: {
        id: clinicId("101"),
        revision: revision("3"),
        templateId: null,
      },
    });
    const view = render(retainedForm(new DraftStore(), onSaved));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    if (discovery === "cancel") {
      expect(await screen.findByText("No se pudo guardar")).toBeVisible();
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
    }
    expect(
      await screen.findByText(/La clínica y su plantilla están guardadas/),
    ).toBeVisible();
    const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
    expect(name).toBeDisabled();
    vi.mocked(finishClinicSave).mockResolvedValueOnce({
      status: "failed",
      message: "outage",
      reset: false,
    });
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(finishClinicSave).toHaveBeenCalledTimes(2));
    expect(
      screen.getByText(/La clínica y su plantilla están guardadas/),
    ).toBeVisible();
    expect(name).toBeDisabled();
    vi.mocked(finishClinicSave).mockRejectedValueOnce(
      new Error("lost cleanup reply"),
    );
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(finishClinicSave).toHaveBeenCalledTimes(3));
    expect(name).toBeDisabled();
    expect(screen.queryByText("No se pudo guardar")).not.toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    vi.mocked(finishClinicSave).mockResolvedValueOnce({
      status: "saved",
      cleanupPending: false,
      target: {
        id: clinicId("101"),
        revision: revision("3"),
        templateId: null,
      },
    });
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    const id = vi.mocked(beginClinicSave).mock.calls[0][0].requestId;
    expect(beginClinicSave).toHaveBeenCalledTimes(1);
    expect(cancelClinicSave).toHaveBeenCalledExactlyOnceWith(id, "owner");
    for (const [requestId] of vi.mocked(finishClinicSave).mock.calls)
      expect(requestId).toBe(id);
    view.unmount();
  },
);

it.each(["save", "cancel-discovery"])(
  "restores the retained %s outcome after route unmount without allowing silently ignored edits",
  async (entry) => {
    const user = userEvent.setup(),
      store = new DraftStore(),
      onSaved = vi.fn();
    if (entry === "save")
      vi.mocked(finishClinicSave).mockResolvedValueOnce({
        status: "saved",
        cleanupPending: true,
        target: {
          id: clinicId("101"),
          revision: revision("3"),
          templateId: null,
        },
      });
    else {
      vi.mocked(finishClinicSave).mockRejectedValueOnce(
        new Error("Save reply lost"),
      );
      vi.mocked(cancelClinicSave).mockResolvedValueOnce({
        status: "saved",
        cleanupPending: true,
        target: {
          id: clinicId("101"),
          revision: revision("3"),
          templateId: null,
        },
      });
    }
    const view = render(retainedForm(store, onSaved));
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    if (entry === "cancel-discovery") {
      await screen.findByText("No se pudo guardar");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
    }
    await screen.findByText(/La clínica y su plantilla están guardadas/);
    view.rerender(retainedForm(store, onSaved, false));
    view.rerender(retainedForm(store, onSaved));
    expect(
      screen.getByText(/La clínica y su plantilla están guardadas/),
    ).toBeVisible();
    const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
    expect(name).toBeDisabled();
    await user.type(name, "discarded edit");
    expect(name).toHaveValue("Committed name");
    expect(new FormData(name.closest("form")!).get("name")).toBeNull();
    vi.mocked(finishClinicSave).mockRejectedValueOnce(
      new Error("restored retry lost"),
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(finishClinicSave).toHaveBeenCalledTimes(2));
    expect(name).toBeDisabled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.queryByText("No se pudo guardar")).not.toBeInTheDocument();
    vi.mocked(finishClinicSave).mockResolvedValueOnce({
      status: "saved",
      cleanupPending: false,
      target: {
        id: clinicId("101"),
        revision: revision("3"),
        templateId: null,
      },
    });
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
    expect(beginClinicSave).toHaveBeenCalledTimes(1);
    const id = vi.mocked(beginClinicSave).mock.calls[0][0].requestId;
    for (const [requestId] of vi.mocked(finishClinicSave).mock.calls)
      expect(requestId).toBe(id);
  },
);

it("recovers the original request when finish resolves after a newer edit was restored", async () => {
  const store = new DraftStore();
  const user = userEvent.setup();
  const onSaved = vi.fn();
  const receipt = {
    status: "saved" as const,
    cleanupPending: false,
    target: { id: clinicId("1"), revision: revision("3"), templateId: null },
  };
  let release!: () => void;
  vi.mocked(finishClinicSave).mockReturnValueOnce(
    new Promise((resolve) => {
      release = () => resolve(receipt);
    }),
  );
  vi.mocked(cancelClinicSave).mockResolvedValueOnce(receipt);
  const view = render(retainedForm(store, onSaved));
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await waitFor(() => expect(finishClinicSave).toHaveBeenCalledOnce());
  const id = vi.mocked(finishClinicSave).mock.calls[0][0];
  view.rerender(retainedForm(store, onSaved, false));
  view.rerender(retainedForm(store, onSaved));
  const name = screen.getByRole("textbox", { name: /Nombre de la clínica/ });
  await user.type(name, " updated");
  await act(async () => release());
  expect(onSaved).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  await screen.findByRole("button", { name: "Guardar cambios pendientes" });
  expect(cancelClinicSave).toHaveBeenCalledWith(id, "owner");
  expect(beginClinicSave).toHaveBeenCalledOnce();
  expect(name).toHaveValue("Committed name updated");
});

it.each(["away", "returned", "edited", "failed", "cancel"])(
  "settles creation and the submitting editor after unmount (%s)",
  async (scenario) => {
    const store = new DraftStore();
    const user = userEvent.setup();
    let resolve!: () => void;
    if (scenario === "cancel") {
      vi.mocked(finishClinicSave).mockRejectedValueOnce(new Error("lost"));
      vi.mocked(cancelClinicSave).mockReturnValueOnce(
        new Promise((done) => {
          resolve = () => done({ status: "cancelled", cleanupPending: false });
        }),
      );
    } else {
      vi.mocked(finishClinicSave).mockReturnValueOnce(
        new Promise((done, fail) => {
          resolve = () =>
            scenario === "failed"
              ? fail(new Error("lost"))
              : done({
                  status: "saved",
                  cleanupPending: false,
                  target: {
                    id: clinicId("101"),
                    revision: revision("1"),
                    templateId: null,
                  },
                });
        }),
      );
    }
    const ui = () => (
      <ContinuityDrafts value={{ store, scope: "/clinics" }}>
        <ClinicCreation ownerId="owner" />
      </ContinuityDrafts>
    );
    const view = render(ui());
    const open = () =>
      user.click(screen.getByRole("button", { name: "Nueva clínica" }));
    const name = () =>
      screen.getByRole("textbox", { name: "Nombre de la clínica" });
    await open();
    await user.type(name(), "Submitted");
    await user.type(
      screen.getByRole("textbox", { name: "Porcentaje por defecto" }),
      "18",
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(finishClinicSave).toHaveBeenCalledOnce());
    if (scenario === "cancel") {
      await screen.findByText("No se pudo guardar");
      await user.click(screen.getByRole("button", { name: "Cancelar" }));
      await waitFor(() => expect(cancelClinicSave).toHaveBeenCalledOnce());
    }
    view.rerender(<></>);
    if (scenario !== "away") view.rerender(ui());
    if (scenario === "edited") await user.type(name(), " newer");
    await act(async () => resolve());
    if (scenario === "away") view.rerender(ui());
    if (scenario === "edited" || scenario === "failed") {
      expect(name()).toHaveValue(
        scenario === "edited" ? "Submitted newer" : "Submitted",
      );
    } else {
      expect(screen.queryByRole("dialog")).toBeNull();
      view.rerender(<></>);
      view.rerender(ui());
      expect(screen.queryByRole("dialog")).toBeNull();
      await open();
      expect(name()).toHaveValue("");
    }
  },
);
