import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MonthlyScopeFilters } from "./monthly-scope-filters";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const clinic = { id: "9007199254740993", name: "Centro", active: true };

describe.each(["/activity", "/summary"] as const)(
  "%s monthly filters",
  (path) => {
    function setup(clinicId: string | null = null) {
      const user = userEvent.setup();
      render(
        <MonthlyScopeFilters
          path={path}
          label="Filtros"
          scope={{ year: 2026, month: 10, clinicId }}
          clinicOptions={[clinic]}
        />,
      );
      return user;
    }

    beforeEach(() => {
      push.mockClear();
    });

    it("applies the same all-clinics URL as the previous month link", async () => {
      const user = setup();
      const previous = screen.getByRole("link", { name: "Mes anterior" });
      await user.selectOptions(screen.getByLabelText("Mes"), "09");
      await user.click(screen.getByRole("button", { name: "Aplicar" }));

      expect(previous).toHaveAttribute("href", `${path}?year=2026&month=09`);
      expect(push).toHaveBeenCalledExactlyOnceWith(
        previous.getAttribute("href"),
        {
          scroll: false,
        },
      );
    });

    it("omits a cleared clinic when applying a new year with Enter", async () => {
      const user = setup(clinic.id);
      await user.selectOptions(screen.getByLabelText("Clínica"), "");
      const year = screen.getByLabelText("Año");
      await user.clear(year);
      await user.type(year, "2025{Enter}");

      expect(push).toHaveBeenCalledExactlyOnceWith(
        `${path}?year=2025&month=10`,
        {
          scroll: false,
        },
      );
    });

    it("preserves the selected clinic ID and requires a valid year", async () => {
      const user = setup();
      await user.selectOptions(screen.getByLabelText("Clínica"), clinic.id);
      const year = screen.getByLabelText("Año");
      await user.clear(year);
      await user.type(year, "0000{Enter}");
      expect(push).not.toHaveBeenCalled();

      await user.clear(year);
      await user.type(year, "0001{Enter}");
      expect(push).toHaveBeenCalledExactlyOnceWith(
        `${path}?year=0001&month=10&clinic=${clinic.id}`,
        { scroll: false },
      );
    });
  },
);
