import {
  ContinuityDrafts,
  DraftStore,
} from "../../_components/continuity-drafts";
import { clinicId, activityId } from "@/testing/identifiers";
import { ActivityVisit } from "./activity-visit";
import {
  act,
  fireEvent,
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import type { ActivityViewData } from "@/lib/activity/activity";
import { SavedActivityResults } from "./saved-activity-results";

const data: ActivityViewData = {
  scope: { year: 2026, month: 10, clinicId: null },
  clinicOptions: [
    {
      id: clinicId("1"),
      name: "Centro",
      active: true,
      percentageBasisPoints: 2500,
    },
  ],
  canCreate: true,
  rows: [
    {
      id: activityId("9007199254740992"),
      date: "2026-10-08",
      clinicId: clinicId("1"),
      description: "Consulta",
      calculationMode: "percentage",
      appliedPercentageBasisPoints: 2000,
      appliedIrpfBasisPoints: 1500,
      priceCents: BigInt("10000"),
      grossCents: BigInt("2000"),
      netCents: BigInt("1700"),
    },
    {
      id: activityId("9007199254740993"),
      date: "2026-10-08",
      clinicId: clinicId("1"),
      description: "Gasto",
      calculationMode: "percentage",
      appliedPercentageBasisPoints: 2000,
      appliedIrpfBasisPoints: 1500,
      priceCents: BigInt("-1000"),
      grossCents: BigInt("-200"),
      netCents: BigInt("-170"),
    },
  ],
  totals: {
    priceCents: BigInt("9000"),
    grossCents: BigInt("1800"),
    netCents: BigInt("1530"),
    rowCount: 2,
  },
};

// jsdom has no modal top layer or scrolling.
mockDialog();

beforeEach(() => {
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

// A confirmed write can resolve before the refreshed list removes the opener.
function visibleTrigger(trigger: HTMLElement) {
  Object.defineProperty(trigger, "getClientRects", {
    value: () => [new DOMRect(0, 0, 40, 40)],
  });
  return trigger;
}

function openResults(view = data) {
  const save = vi.fn();
  const remove = vi.fn();
  render(
    <ActivityVisit>
      <SavedActivityResults
        data={view}
        lastEntered="2026-10-08"
        ownerId="owner"
        saveActivityAction={save}
        deleteActivityAction={remove}
      />
    </ActivityVisit>,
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
      clinicId: clinicId("1"),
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

it("reopens the current row after cancellation and a server refresh in either layout", async () => {
  const user = userEvent.setup();
  const results = (view: ActivityViewData) => (
    <SavedActivityResults
      data={view}
      ownerId="owner"
      saveActivityAction={vi.fn()}
      deleteActivityAction={vi.fn()}
    />
  );
  const view = render(results(data));
  const table = within(screen.getByRole("table"));
  const cards = within(screen.getByRole("list"));
  await user.click(
    table.getByRole("button", { name: /Editar actividad.*Consulta/ }),
  );
  const concept = () => screen.getByRole("textbox", { name: "Concepto" });
  await user.type(concept(), " pendiente");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(
    cards.getByRole("button", { name: /Editar actividad.*Consulta/ }),
  );
  expect(concept()).toHaveValue("Consulta");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));

  const refreshed = {
    ...data,
    rows: [{ ...data.rows[0], description: "Revisión" }, data.rows[1]],
  };
  view.rerender(results(refreshed));
  expect(table.getByText("Revisión")).toBeVisible();
  expect(cards.getByText("Revisión")).toBeVisible();
  view.rerender(
    results({
      ...refreshed,
      clinicOptions: [{ ...data.clinicOptions[0], name: "Norte" }],
    }),
  );
  for (const layout of [table, cards]) {
    await user.click(
      layout.getByRole("button", { name: /Editar actividad.*Norte.*Revisión/ }),
    );
    expect(concept()).toHaveValue("Revisión");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
  }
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
  await user.click(visibleTrigger(trigger));
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(trigger).toHaveFocus();
  expect(remove).not.toHaveBeenCalled();
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(
    await screen.findByText(/Vuelve a intentarlo para eliminar/),
  ).toBeVisible();
  expect(remove).toHaveBeenCalledExactlyOnceWith("9007199254740993");
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(await screen.findByText("Actividad eliminada.")).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Registros de actividad" }),
  ).toHaveFocus();
  expect(remove.mock.calls).toEqual([
    ["9007199254740993"],
    ["9007199254740993"],
  ]);
  expect(screen.queryByRole("dialog")).toBeNull();
});

const filtered = {
  ...data,
  scope: { ...data.scope, clinicId: "1" },
  clinicOptions: [
    ...data.clinicOptions,
    {
      id: clinicId("2"),
      name: "Norte",
      active: true,
      percentageBasisPoints: 3000,
    },
  ],
};

it("remembers a clinic only after creating successfully and retains failed input", async () => {
  const { user, save } = openResults(filtered);
  save
    .mockResolvedValueOnce("clinic-unavailable")
    .mockResolvedValueOnce("saved");
  const create = screen.getByRole("button", { name: "Nueva actividad" });
  await user.click(create);
  const clinic = () => screen.getByRole("combobox", { name: "Clínica" });
  expect(screen.getByLabelText("Fecha")).toHaveValue("2026-10-08");
  expect(clinic()).toHaveValue("1");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(screen.getByRole("textbox", { name: "Importe" })).toHaveFocus();
  expect(save).not.toHaveBeenCalled();
  await user.selectOptions(clinic(), "2");
  await user.type(screen.getByRole("textbox", { name: "Importe" }), "0");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText(/Esta clínica ya no/)).toBeVisible();
  expect(clinic()).toHaveValue("2");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(create);
  expect(clinic()).toHaveValue("1");
  await user.selectOptions(clinic(), "2");
  await user.type(screen.getByRole("textbox", { name: "Importe" }), "0");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText(/Cambia el filtro para verla/)).toBeVisible();
  await user.click(create);
  expect(clinic()).toHaveValue("2");
});

it.each(["table", "list"] as const)(
  "shows signed adjustments and explains moves outside both filters from the %s",
  async (role) => {
    const { user, save } = openResults(filtered);
    save.mockResolvedValue("saved");
    const layout = within(screen.getByRole(role));
    expect(layout.getByText("0,30 €")).toBeInTheDocument();
    expect(layout.getByText("-3,00 €")).toBeInTheDocument();
    await user.click(
      visibleTrigger(
        layout.getByRole("button", { name: /Editar actividad.*Gasto/ }),
      ),
    );
    fireEvent.change(screen.getByLabelText("Fecha"), {
      target: { value: "2026-11-01" },
    });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Clínica" }),
      "2",
    );
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(
      await screen.findByText(/Cambia el periodo y el filtro/),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Registros de actividad" }),
    ).toHaveFocus();
  },
);

it("restores only the matching month and clinic after a failed edit and clears it on save or cancel", async () => {
  const store = new DraftStore();
  const user = userEvent.setup();
  const save = vi
    .fn()
    .mockResolvedValueOnce("failed")
    .mockResolvedValueOnce("saved");
  const results = (month: number, clinic: boolean) => (
    <ContinuityDrafts
      value={{
        store,
        scope:
          "/activity?year=2026&month=" + month + (clinic ? "&clinic=1" : ""),
      }}
    >
      <SavedActivityResults
        data={{
          ...data,
          scope: { year: 2026, month, clinicId: clinic ? clinicId("1") : null },
        }}
        ownerId="owner"
        saveActivityAction={save}
        deleteActivityAction={vi.fn()}
      />
    </ContinuityDrafts>
  );
  const view = render(results(10, false));
  const edit = () =>
    user.click(
      within(screen.getByRole("table")).getByRole("button", {
        name: /Editar actividad.*Consulta/,
      }),
    );
  await edit();
  const description = () => screen.getByRole("textbox", { name: "Concepto" });
  await user.type(description(), " pendiente");
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(
    await screen.findByText(/Los datos introducidos siguen/),
  ).toBeVisible();
  await user.click(description());
  view.rerender(<></>);
  view.rerender(results(11, false));
  expect(screen.queryByRole("dialog")).toBeNull();
  view.rerender(results(10, true));
  expect(screen.queryByRole("dialog")).toBeNull();
  await edit();
  expect(description()).toHaveValue("Consulta");
  await user.type(description(), " filtrada");
  view.rerender(<></>);
  view.rerender(results(10, false));
  expect(description()).toHaveValue("Consulta pendiente");
  expect(screen.queryByText(/Los datos introducidos siguen/)).toBeNull();
  await waitFor(() => expect(description()).toHaveFocus());
  await user.click(screen.getByRole("button", { name: "Guardar" }));
  expect(await screen.findByText("Actividad guardada.")).toBeVisible();
  expect(save.mock.calls[0]).toEqual(save.mock.calls[1]);
  view.rerender(results(10, true));
  expect(description()).toHaveValue("Consulta filtrada");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  for (const filtered of [false, true]) {
    view.rerender(<></>);
    view.rerender(results(10, filtered));
    expect(screen.queryByRole("dialog")).toBeNull();
  }
});

it.each(["away", "returned", "edited", "failed"])(
  "settles only the submitted activity after unmount (%s)",
  async (scenario) => {
    const store = new DraftStore();
    const user = userEvent.setup();
    let resolve!: () => void;
    const save = vi.fn(
      () =>
        new Promise<"failed" | "saved">((done) => {
          resolve = () => done(scenario === "failed" ? "failed" : "saved");
        }),
    );
    const ui = () => (
      <ContinuityDrafts
        value={{ store, scope: "/activity?year=2026&month=10" }}
      >
        <SavedActivityResults
          data={data}
          lastEntered="2026-10-08"
          ownerId="owner"
          saveActivityAction={save}
          deleteActivityAction={vi.fn()}
        />
      </ContinuityDrafts>
    );
    const view = render(ui());
    await user.click(screen.getByRole("button", { name: "Nueva actividad" }));
    const description = () => screen.getByRole("textbox", { name: "Concepto" });
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Clínica" }),
      "1",
    );
    await user.type(description(), "October");
    await user.type(screen.getByRole("textbox", { name: "Importe" }), "10");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(save).toHaveBeenCalledOnce();
    view.rerender(<></>);
    if (scenario !== "away") view.rerender(ui());
    if (scenario === "edited") await user.type(description(), " newer");
    await act(async () => resolve());
    if (scenario === "away") view.rerender(ui());
    if (scenario === "edited" || scenario === "failed") {
      expect(description()).toHaveValue(
        scenario === "edited" ? "October newer" : "October",
      );
    } else {
      expect(screen.queryByRole("dialog")).toBeNull();
      view.rerender(<></>);
      view.rerender(ui());
      expect(screen.queryByRole("dialog")).toBeNull();
      await user.click(screen.getByRole("button", { name: "Nueva actividad" }));
      expect(description()).toHaveValue("");
    }
  },
);
