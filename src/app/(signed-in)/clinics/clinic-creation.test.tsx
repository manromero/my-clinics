import {
  ContinuityDrafts,
  type DraftStore,
} from "../_components/continuity-drafts";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockDialog } from "@/testing/dialog";
import { ClinicCreation } from "./clinic-creation";
vi.mock("./template-actions", () => ({}));
mockDialog();
async function openForm() {
  const user = userEvent.setup();
  render(<ClinicCreation ownerId="owner" />);
  await user.click(screen.getByRole("button", { name: "Nueva clínica" }));
  return {
    user,
    name: screen.getByRole<HTMLInputElement>("textbox", {
      name: "Nombre de la clínica",
    }),
    percentage: screen.getByRole("textbox", { name: "Porcentaje por defecto" }),
  };
}

describe("Clinic creation form", () => {
  it("counts code points and caps a paste while preserving text outside the selection", async () => {
    const { user, name } = await openForm();
    expect(name).toHaveAccessibleDescription("0/200 caracteres");
    expect(name).toHaveFocus();
    await user.paste("🦷".repeat(201));
    expect(name).toHaveValue("🦷".repeat(200));
    expect(name).toHaveAccessibleDescription("200/200 caracteres");

    name.setSelectionRange(100, 102);
    await user.paste("XYZ");
    expect(name).toHaveValue("🦷".repeat(50) + "X" + "🦷".repeat(149));
    expect(name.selectionStart).toBe(101);
    expect(name).toHaveAccessibleDescription("200/200 caracteres");
  });

  it("clears only the edited field error and keeps the user's focus", async () => {
    const { user, name, percentage } = await openForm();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(
      await screen.findByText("Introduce el nombre de la clínica."),
    ).toBeVisible();
    expect(name).toHaveFocus();

    await user.type(name, "Clínica");
    expect(name).not.toHaveAttribute("aria-invalid");
    expect(percentage).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveFocus();

    await user.type(percentage, "25");
    expect(percentage).not.toHaveAttribute("aria-invalid");
    expect(percentage).toHaveFocus();
  });
});

it("restores an unmounted creation draft in its scope and clears it on cancel or new session", async () => {
  const user = userEvent.setup();
  const store: DraftStore = new Map();
  const view = (shown: boolean, drafts = store, scope = "/clinics") => (
    <ContinuityDrafts value={{ store: drafts, scope }}>
      {shown ? <ClinicCreation ownerId="owner" /> : null}
    </ContinuityDrafts>
  );
  const { rerender } = render(view(true));
  await user.click(screen.getByRole("button", { name: "Nueva clínica" }));
  await user.type(
    screen.getByRole("textbox", { name: "Nombre de la clínica" }),
    "Unsaved clinic",
  );
  await user.type(
    screen.getByRole("textbox", { name: "Porcentaje por defecto" }),
    "37,5",
  );
  rerender(view(false));
  rerender(view(true));
  expect(screen.getByRole("dialog")).toBeVisible();
  expect(
    screen.getByRole("textbox", { name: "Nombre de la clínica" }),
  ).toHaveValue("Unsaved clinic");
  expect(
    screen.getByRole("textbox", { name: "Porcentaje por defecto" }),
  ).toHaveValue("37,5");
  await user.click(screen.getByRole("button", { name: "Cancelar" }));
  await user.click(screen.getByRole("button", { name: "Nueva clínica" }));
  expect(
    screen.getByRole("textbox", { name: "Nombre de la clínica" }),
  ).toHaveValue("");
  rerender(view(false));
  rerender(view(true, new Map()));
  expect(screen.queryByRole("dialog")).toBeNull();
});
