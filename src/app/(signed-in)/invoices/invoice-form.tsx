"use client";

import { destinations } from "@/lib/navigation";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffectEvent, useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/lib/components/button/button";
import { TextInput } from "@/lib/components/text-input/text-input";
import { DateInput } from "@/lib/components/date-input/date-input";
import { DecimalInput } from "@/lib/components/decimal-input/decimal-input";
import { Select } from "@/lib/components/select/select";
import { Surface } from "@/lib/components/surface/surface";
import { LoadingState } from "@/lib/components/loading-state/loading-state";
import { Alert } from "@/lib/components/alert/alert";
import { invoiceFields, type InvoiceInputs } from "@/lib/invoices/invoice";
import type { InvoiceClinic } from "@/lib/invoices/invoice-template";
import { defineDraft, useDraft } from "../_components/continuity-drafts";
import { dataRevisionKey } from "../_components/data-invalidation";
import { useInvoicePdf } from "./use-invoice-pdf";
import { InvoicePreview } from "./invoice-preview";

const invoiceDraft = defineDraft<InvoiceInputs & { clinicId: string }>();

type InvoiceClinicState =
  | { status: "loading" }
  | { status: "failure" }
  | { status: "ready"; clinics: InvoiceClinic[] };

export function InvoiceForm({
  today,
  state,
  dataVersion = "initial",
}: {
  today: string;
  state: InvoiceClinicState;
  dataVersion?: string;
}) {
  const {
    value: { number, date, gross, clinicId },
    update,
  } = useDraft(invoiceDraft, () => ({
    number: "",
    date: today,
    gross: "",
    clinicId: "",
  }));
  function change(field: keyof InvoiceInputs | "clinicId", value: string) {
    update((previous) => ({ ...previous, [field]: value }));
  }
  const [touched, setTouched] = useState({
    number: false,
    date: false,
    gross: false,
  });
  const router = useRouter();
  const clinics = state.status === "ready" ? state.clinics : [];
  const clinic = clinics.find(({ id }) => id === clinicId);
  const fields = useMemo(
    () => invoiceFields({ number, date, gross }),
    [number, date, gross],
  );
  const pdf = useInvoicePdf(clinic, fields, dataVersion);
  const invalidate = useEffectEvent(() => {
    flushSync(() => change("clinicId", ""));
    // Separate sign-ins also need fresh metadata.
    router.refresh();
  });
  // Keep the listener installed across shell refreshes. The history guard
  // can replace the draft context during this same storage event.
  useLayoutEffect(() => {
    const changed = (event: Event) => {
      if (event instanceof StorageEvent && event.key !== dataRevisionKey)
        return;
      invalidate();
    };
    window.addEventListener("storage", changed, true);
    window.addEventListener(dataRevisionKey, changed);
    return () => {
      window.removeEventListener("storage", changed, true);
      window.removeEventListener(dataRevisionKey, changed);
    };
  }, []);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Surface as="section" aria-labelledby="invoice-form-title">
        <form
          className="space-y-6"
          onSubmit={(event) => event.preventDefault()}
          noValidate
        >
          <div className="space-y-2">
            <p className="font-label text-caption font-semibold uppercase tracking-widest text-primary">
              Datos de emisión
            </p>
            <h2
              id="invoice-form-title"
              className="font-headline text-title font-semibold"
            >
              Nueva factura
            </h2>
            <p className="text-on-surface-variant">
              Introduce los datos de la factura y revisa el cálculo.
            </p>
          </div>
          {state.status === "loading" && (
            <LoadingState label="Cargando clínicas…" />
          )}
          {state.status === "failure" && (
            <Alert
              title="No se han podido cargar las clínicas"
              action={{ label: "Reintentar", onClick: () => router.refresh() }}
            >
              Los datos introducidos se conservan al reintentar.
            </Alert>
          )}
          <Select
            label="Clínica"
            required
            value={clinicId}
            placeholder="Selecciona una clínica"
            disabled={state.status !== "ready" || clinics.length === 0}
            options={clinics.map((item) => ({
              value: item.id,
              label: `${item.name}${item.active ? "" : " · Inactiva"}`,
            }))}
            onChange={(event) => change("clinicId", event.currentTarget.value)}
          />
          {state.status === "ready" && clinics.length === 0 && (
            <p className="text-on-surface-variant">
              Todavía no hay clínicas.{" "}
              <Link
                className="text-primary underline"
                href={destinations.clinics.href}
              >
                Crear una clínica
              </Link>
              .
            </p>
          )}
          {clinic && (
            <p className="rounded-lg bg-surface-container-low p-3 text-sm text-on-surface-variant">
              {clinic.templateName ? (
                `Plantilla: ${clinic.templateName}`
              ) : (
                <>
                  Esta clínica no tiene plantilla. Asigna una desde{" "}
                  <Link
                    className="text-primary underline"
                    href={destinations.clinics.href}
                  >
                    Clínicas
                  </Link>{" "}
                  para generar la factura.
                </>
              )}
            </p>
          )}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <TextInput
              label="Número de factura"
              required
              inputMode="numeric"
              value={number}
              help="De 1 a 9999, hasta cuatro dígitos. Se conservan los ceros iniciales."
              error={
                touched.number && !fields.number
                  ? "Introduce de uno a cuatro dígitos, con valor mayor que cero."
                  : undefined
              }
              onChange={(event) => {
                change("number", event.currentTarget.value);
                setTouched((old) => ({ ...old, number: false }));
              }}
              onBlur={() => setTouched((old) => ({ ...old, number: true }))}
            />
            <DateInput
              label="Fecha de emisión"
              required
              inputFormat="dd/MM/yyyy"
              value={date}
              help="dd/MM/yyyy · Hoy en Europe/Madrid."
              error={
                touched.date && !fields.date
                  ? "Introduce una fecha válida en formato dd/MM/yyyy."
                  : undefined
              }
              onChange={(event) => {
                change("date", event.currentTarget.value);
                setTouched((old) => ({ ...old, date: false }));
              }}
              onBlur={() => setTouched((old) => ({ ...old, date: true }))}
            />
          </div>
          <DecimalInput
            label="Importe bruto"
            required
            value={gross}
            allowNegative={false}
            min="0.01"
            adornment="€"
            help="Importe profesional, sin aplicar porcentajes de clínica ni importar actividad. Mínimo 0,01 €, hasta dos decimales."
            error={
              touched.gross && !fields.gross
                ? "Introduce un importe positivo con hasta dos decimales."
                : undefined
            }
            onValueChange={(value) => {
              change("gross", value);
              setTouched((old) => ({ ...old, gross: false }));
            }}
            onBlur={() => setTouched((old) => ({ ...old, gross: true }))}
          />
          <dl
            className="space-y-4 rounded-xl bg-surface-container-low p-5"
            aria-live="polite"
          >
            {[
              ["Importe bruto", fields.gross],
              ["Retención IRPF (15% fijo)", fields.withholding],
              ["Total a cobrar", fields.net],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <dt>{label}</dt>
                <dd className="font-semibold tabular-nums">{value || "—"}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-on-surface-variant">
            El IRPF de facturas es siempre del 15%, independiente del ajuste de
            actividad.
          </p>
          <Button
            type="button"
            disabled={!pdf.download}
            onClick={pdf.download}
            aria-describedby="invoice-status"
          >
            Descargar factura PDF
          </Button>
        </form>
      </Surface>
      <Surface
        as="section"
        variant="tonal"
        aria-labelledby="invoice-preview-title"
        className="lg:min-h-[620px]"
      >
        <div className="space-y-5">
          <h2
            id="invoice-preview-title"
            className="font-headline text-title font-semibold"
          >
            Vista previa del PDF
          </h2>
          <Button
            type="button"
            variant="secondary"
            disabled={!pdf.download}
            onClick={pdf.download}
            aria-describedby="invoice-status"
          >
            Descargar PDF
          </Button>
          <p
            id="invoice-status"
            role="status"
            className="text-sm text-on-surface-variant"
          >
            {pdf.status === "pending"
              ? "Actualizando factura… La descarga estará disponible cuando el PDF esté actualizado."
              : pdf.status === "error"
                ? "El PDF no está disponible. Reintenta; tus datos se conservan."
                : pdf.status === "ready"
                  ? pdf.download
                    ? "PDF actualizado y listo para descargar."
                    : "Vista previa parcial. Completa los campos obligatorios para descargar."
                  : "Selecciona una clínica con plantilla para ver el PDF. No se ha generado ningún documento."}
          </p>
          <div className="min-h-64 rounded-xl bg-surface-container p-3 sm:min-h-96 sm:p-6">
            {pdf.status === "pending" && (
              <LoadingState label="Preparando PDF…" />
            )}
            {pdf.status === "error" && (
              <Alert
                title="No se ha podido preparar o mostrar el PDF"
                action={{ label: "Reintentar", onClick: pdf.retry }}
              >
                Comprueba la plantilla en{" "}
                <Link
                  className="text-primary underline"
                  href={destinations.clinics.href}
                >
                  Clínicas
                </Link>{" "}
                o vuelve a intentarlo.
              </Alert>
            )}
            {pdf.status === "ready" && (
              <InvoicePreview bytes={pdf.bytes} onError={pdf.renderError} />
            )}
          </div>
        </div>
      </Surface>
    </div>
  );
}
