import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LoadError } from "./load-error";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

it("allows only one refresh at a time and offers another retry when the error remains", async () => {
  const user = userEvent.setup();
  const response = Promise.withResolvers<void>();
  refresh.mockReturnValueOnce(response.promise);
  render(
    <LoadError
      title="No se pudo cargar el resumen"
      pendingLabel="Cargando resumen…"
    >
      Vuelve a intentarlo para consultar los totales del periodo.
    </LoadError>,
  );

  const retry = screen.getByRole("button", { name: "Reintentar" });
  await user.tab();
  expect(retry).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(retry).toHaveAccessibleName("Cargando resumen…");
  expect(retry).toBeDisabled();
  expect(retry).toHaveAttribute("aria-busy", "true");
  await user.click(retry);
  expect(refresh).toHaveBeenCalledOnce();

  await act(async () => response.resolve());
  expect(screen.getByRole("alert")).toHaveTextContent(
    "No se pudo cargar el resumen",
  );
  expect(retry).toHaveAccessibleName("Reintentar");
  expect(retry).toBeEnabled();
  expect(retry).not.toHaveAttribute("aria-busy");
  await user.click(retry);
  expect(refresh).toHaveBeenCalledTimes(2);
});
