import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { DateInput } from "../date-input/date-input";
import { Select } from "../select/select";
import { TextInput } from "../text-input/text-input";

it("keeps optional controls and their messages distinct when they share an external description", () => {
  const shared = {
    "aria-describedby": "note  note",
    help: "Ayuda",
    error: "Revisa el valor",
  };
  render(
    <>
      <p id="note">Nota común</p>
      <TextInput label="Concepto" {...shared} />
      <DateInput label="Fecha" {...shared} />
      <Select label="Clínica" options={[]} {...shared} id="clinic" />
    </>,
  );

  expect(screen.getAllByText("Opcional")).toHaveLength(3);
  const localIds = new Set<string>();
  for (const label of ["Concepto", "Fecha", "Clínica"]) {
    const control = screen.getByLabelText(label);
    expect(control).not.toBeRequired();
    expect(control).toHaveAccessibleDescription(
      "Nota común Ayuda Revisa el valor",
    );
    const references = control.getAttribute("aria-describedby")!.split(" ");
    expect(references).toEqual([
      "note",
      `${control.id}-help`,
      `${control.id}-error`,
    ]);
    for (const id of references.slice(1)) {
      expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
      localIds.add(id);
    }
  }
  expect(localIds.size).toBe(6);
});
