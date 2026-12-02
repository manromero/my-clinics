"use client";

import { useEffect, useRef, useState } from "react";
import { fillInvoicePdf } from "./fill-invoice-pdf";
import type { InvoiceClinic, InvoiceInputs } from "./invoice-contracts";

type Output =
  | { key: string; status: "ready"; bytes: Uint8Array }
  | { key: string; status: "error" };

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
  const key = JSON.stringify([
    dataVersion,
    clinic?.id,
    clinic?.revision,
    clinic?.templateId,
    inputs.number,
    inputs.date,
    inputs.gross,
    retry,
  ]);
  const templateId = clinic?.templateId;
  const clinicId = clinic?.id;
  useEffect(() => {
    if (!clinicId || !templateId) return;
    const controller = new AbortController();
    const snapshot = JSON.parse(key) as [
      string,
      string,
      string,
      string,
      string,
      string,
      string,
      number,
    ];
    async function generate() {
      try {
        let template =
          templateCache.current?.key === templateKey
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
          templateCache.current = { key: templateKey, bytes: template };
        }
        const result = await fillInvoicePdf(template, {
          number: snapshot[4],
          date: snapshot[5],
          gross: snapshot[6],
        });
        if (controller.signal.aborted) return;
        setOutput(
          result.ok
            ? { key, status: "ready", bytes: result.bytes }
            : { key, status: "error" },
        );
      } catch {
        if (!controller.signal.aborted) setOutput({ key, status: "error" });
      }
    }
    void generate();
    return () => controller.abort();
  }, [key, clinicId, templateId, templateKey]);
  const current = output?.key === key ? output : undefined;
  return {
    key,
    status: !templateId ? "empty" : (current?.status ?? "pending"),
    bytes: current?.status === "ready" ? current.bytes : undefined,
    retry: () => setRetry((value) => value + 1),
    renderError: () => setOutput({ key, status: "error" }),
  };
}
