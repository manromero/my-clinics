"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fillInvoicePdf } from "./fill-invoice-pdf";
import type { InvoiceClinic, InvoiceInputs } from "./invoice-contracts";

type Generation = { templateKey: string; inputs: InvoiceInputs };
type Output =
  | { generation: Generation; status: "ready"; bytes: Uint8Array }
  | { generation: Generation; status: "error" };

// Only raw inputs enter continuity drafts. Every mount obtains private bytes anew.
export function useInvoicePdf(
  clinic: InvoiceClinic | undefined,
  inputs: InvoiceInputs,
  dataVersion: string,
) {
  const [retry, setRetry] = useState(0);
  const [output, setOutput] = useState<Output>();
  const templateCache = useRef<{ key: string; bytes: Uint8Array } | undefined>(
    undefined,
  );
  const templateKey = JSON.stringify([
    dataVersion,
    clinic?.id,
    clinic?.revision,
    clinic?.templateId,
    retry,
  ]);
  useEffect(
    () => () => {
      templateCache.current = undefined;
    },
    [templateKey],
  );
  const { number, date, gross } = inputs;
  // Returning to identical inputs starts a new generation, even with cached template bytes.
  const generation = useMemo(
    () => ({ templateKey, inputs: { number, date, gross } }),
    [templateKey, number, date, gross],
  );
  const templateId = clinic?.templateId;
  const clinicId = clinic?.id;
  useEffect(() => {
    if (!clinicId || !templateId) return;
    const controller = new AbortController();
    async function generate() {
      try {
        let template =
          templateCache.current?.key === generation.templateKey
            ? templateCache.current.bytes
            : undefined;
        if (!template) {
          const response = await fetch(
            `/api/clinic-templates/${clinicId}/${templateId}`,
            { cache: "no-store", signal: controller.signal },
          );
          if (!response.ok) throw new Error("Template unavailable");
          template = new Uint8Array(await response.arrayBuffer());
          if (controller.signal.aborted) return;
          templateCache.current = {
            key: generation.templateKey,
            bytes: template,
          };
        }
        const result = await fillInvoicePdf(template, generation.inputs);
        if (controller.signal.aborted) return;
        setOutput(
          result.ok
            ? { generation, status: "ready", bytes: result.bytes }
            : { generation, status: "error" },
        );
      } catch {
        if (!controller.signal.aborted)
          setOutput({ generation, status: "error" });
      }
    }
    void generate();
    return () => controller.abort();
  }, [generation, clinicId, templateId]);
  const current = output?.generation === generation ? output : undefined;
  return {
    status: !templateId ? "empty" : (current?.status ?? "pending"),
    bytes: current?.status === "ready" ? current.bytes : undefined,
    retry: () => setRetry((value) => value + 1),
    renderError: () =>
      setOutput((previous) =>
        previous?.generation === generation
          ? { generation, status: "error" }
          : previous,
      ),
  };
}
