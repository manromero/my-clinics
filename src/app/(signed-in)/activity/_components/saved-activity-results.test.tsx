import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ActivityViewData } from "../_lib/activity-view";
import { SavedActivityResults } from "./saved-activity-results";

const data: ActivityViewData = {
  scope: { year: 2026, month: 10, clinicId: null },
  clinicOptions: [
    { id: "1", name: "Centro", active: true, percentageBasisPoints: 2500 },
  ],
  canCreate: true,
  rows: [
    {
      id: "9007199254740992",
      date: "2026-10-08",
      clinicId: "1",
      description: "Consulta",
      calculationMode: "percentage",
      appliedPercentageBasisPoints: 2000,
      appliedIrpfBasisPoints: 1500,
      priceCents: "10000",
      grossCents: "2000",
      netCents: "1700",
    },
    {
      id: "9007199254740993",
      date: "2026-10-08",
      clinicId: "1",
      description: "Gasto",
      calculationMode: "percentage",
      appliedPercentageBasisPoints: 2000,
      appliedIrpfBasisPoints: 1500,
      priceCents: "-1000",
      grossCents: "-200",
      netCents: "-170",
    },
  ],
  totals: {
    priceCents: "9000",
    grossCents: "1800",
    netCents: "1530",
    rowCount: 2,
  },
};

// jsdom has no modal top layer or scrolling.
beforeEach(() => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
  Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

function openResults() {
  const save = vi.fn();
  const remove = vi.fn();
  render(
    <SavedActivityResults
      data={data}
      ownerId="owner"
      saveActivityAction={save}
      deleteActivityAction={remove}
    />,
  );
  return { user: userEvent.setup(), save, remove };
}

it("edits at the saved rate and retains the exact row and draft through a failed write", async () => {
  const { user, save } = openResults();
  let fail!: () => void;
  save
    .mockReturnValueOnce(
      new Promise((resolve) => {
        fail = () => resolve("failed");
      }),
    )
    .mockResolvedValueOnce("saved");
  const table = within(screen.getByRole("table"));
  await user.click(
    table.getByRole("button", { name: /Editar actividad.*Consulta/ }),
  );
  const price = screen.getByRole("textbox", { name: "Importe" });
  await user.clear(price);
  await user.type(price, "10");
  const preview = within(
    screen.getByRole("region", { name: "Previsión de ganancias" }),
  );
  expect(preview.getByText("2,00 €")).toBeVisible();
  expect(preview.getByText("1,70 €")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
  expect(save).toHaveBeenCalledExactlyOnceWith(
    {
      date: "2026-10-08",
      clinicId: "1",
      description: "Consulta",
      calculationMode: "percentage",
      priceCents: "1000",
      directCents: null,
    },
    "9007199254740992",
  );
  await act(async () => fail());
  expect(screen.getByText(/Los datos introducidos siguen/)).toBeVisible();
  expect(price).toHaveValue("10");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText("Actividad guardada.")).toBeVisible();
  expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("marks the negative entry in both layouts and only deletes that row after confirmation", async () => {
  const { user, remove } = openResults();
  remove
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce("saved");
  const row = within(screen.getByRole("row", { name: /Gasto/ }));
  expect(row.getByText("Importe negativo")).toBeVisible();
  const cards = within(screen.getByRole("list"));
  const expense = cards.getByText("Gasto").closest("li");
  expect(expense).toHaveTextContent("Importe negativo");
  const trigger = cards.getByRole("button", {
    name: /Eliminar actividad.*Gasto/,
  });
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(remove).not.toHaveBeenCalled();
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(
    await screen.findByText(/Vuelve a intentarlo para eliminar/),
  ).toBeVisible();
  expect(remove).toHaveBeenCalledExactlyOnceWith("9007199254740993");
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(await screen.findByText("Actividad eliminada.")).toBeVisible();
  expect(remove.mock.calls).toEqual([
    ["9007199254740993"],
    ["9007199254740993"],
  ]);
  expect(screen.queryByRole("dialog")).toBeNull();
});
