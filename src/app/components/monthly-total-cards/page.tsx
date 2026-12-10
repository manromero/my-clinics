import type { Metadata } from "next";
import { Catalogue } from "../catalogue";
import { MonthlyTotalCardsSpecimen } from "./monthly-total-cards-specimen";

export const metadata: Metadata = {
  title: "MonthlyTotalCards · Totales mensuales | MyClinics",
  description:
    "Totales compartidos de Actividad y Resumen con ajustes firmados.",
};

export default function Page() {
  return (
    <Catalogue
      wide
      title="MonthlyTotalCards · Totales mensuales"
      description="Las mismas cinco medidas de Actividad y Resumen: facturación, ganancia bruta, ajuste IRPF, ganancia tras IRPF y registros."
      sections={[
        {
          id: "totales-mensuales",
          title: "Importes y signos",
          description:
            "Ejemplos sintéticos en memoria. El ajuste es la diferencia entre el neto y el bruto guardados; el título no recalcula los importes al 15%.",
          examples: [
            {
              id: "monthly-total-cards",
              title: "MonthlyTotalCards",
              content: <MonthlyTotalCardsSpecimen />,
            },
          ],
        },
      ]}
    />
  );
}
