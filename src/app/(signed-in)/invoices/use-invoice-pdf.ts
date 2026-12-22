"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fillInvoicePdf } from "@/lib/invoices/fill-invoice-pdf";
import { invoiceFilename, type InvoiceFields } from "@/lib/invoices/invoice";
import {
  readInvoiceTemplate,
  type InvoiceClinic,
  type InvoiceTemplate,
} from "@/lib/invoices/invoice-template";
import { downloadInvoice } from "./download-invoice";

type Generation = Readonly<{
  template: InvoiceTemplate;
  fields: InvoiceFields;
}>;
type Output =
  | { generation: Generation; status: "ready"; bytes: Uint8Array }
  | { generation: Generation; status: "error" };

// This cache lives only for one selection, including its revision and retry.
function usePrivateTemplate(template: InvoiceTemplate | undefined) {
  const [result, setResult] = useState<
    | { template: InvoiceTemplate; status: "loaded"; bytes: Uint8Array }
    | { template: InvoiceTemplate; status: "error" }
  >();
  useEffect(() => {
    if (!template) return;
    const controller = new AbortController();
    const finish = (bytes: Uint8Array | null) => {
      if (controller.signal.aborted) return;
      setResult(
        bytes
          ? { template, status: "loaded", bytes }
          : { template, status: "error" },
      );
    };
    void readInvoiceTemplate(template, controller.signal).then(finish, () =>
      finish(null),
    );
    return () => controller.abort();
  }, [template]);

  if (result && result.template !== template) {
    setResult(undefined);
    return undefined;
  }
  return result;
}

export function useInvoicePdf(
  clinic: InvoiceClinic | undefined,
  fields: InvoiceFields,
  dataVersion: string,
) {
  const [retry, setRetry] = useState(0);
  const [output, setOutput] = useState<Output>();
  const { id: clinicId, name: clinicName, templateId, revision } = clinic ?? {};
  const template = useMemo(
    () =>
      clinicId && clinicName && templateId && revision
        ? { clinicId, clinicName, templateId, revision, dataVersion, retry }
        : undefined,
    [clinicId, clinicName, templateId, revision, dataVersion, retry],
  );
  const source = usePrivateTemplate(template);
  // A → B → A must never revive the first A, even with identical values.
  const generation = useMemo(
    () => template && { template, fields },
    [template, fields],
  );
  useEffect(() => {
    if (!generation || source?.status !== "loaded") return;
    let cancelled = false;
    const failure = () => {
      if (!cancelled) setOutput({ generation, status: "error" });
    };
    void fillInvoicePdf(source.bytes, generation.fields).then((result) => {
      if (cancelled) return;
      if (!result.ok) return failure();
      setOutput({ generation, status: "ready", bytes: result.bytes });
    }, failure);
    return () => {
      cancelled = true;
    };
  }, [generation, source]);

  const renderError = useCallback(() => {
    if (!generation) return;
    setOutput((previous) =>
      previous?.generation === generation
        ? { generation, status: "error" }
        : previous,
    );
  }, [generation]);

  // Drop the previous document during render, before either button can use it.
  if (output && output.generation !== generation) setOutput(undefined);
  if (!generation) return { status: "empty" } as const;
  if (
    source?.status === "error" ||
    (output?.generation === generation && output.status === "error")
  )
    return {
      status: "error",
      retry: () => setRetry((value) => value + 1),
    } as const;

  if (output?.generation !== generation || output.status !== "ready")
    return { status: "pending" } as const;
  const { number, date, gross } = generation.fields;
  const filename =
    number && date && gross
      ? invoiceFilename(number, generation.template.clinicName)
      : undefined;
  return {
    status: "ready",
    bytes: output.bytes,
    renderError,
    download: filename
      ? () => downloadInvoice(output.bytes, filename)
      : undefined,
  } as const;
}
