"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, RenderTask } from "pdfjs-dist";
import { LoadingState } from "@/lib/components/loading-state/loading-state";

export function InvoicePreview({
  bytes,
  onError,
}: {
  bytes: Uint8Array;
  onError: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const error = useRef(onError);
  useEffect(() => {
    error.current = onError;
  }, [onError]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const container = root.current!;
    let cancelled = false;
    let loading: PDFDocumentLoadingTask | undefined;
    let rendering: RenderTask | undefined;
    async function render() {
      try {
        const pdfjs = await import("pdfjs-dist");
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        loading = pdfjs.getDocument({
          data: bytes.slice(),
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
          wasmUrl: "/pdfjs/wasm/",
          isEvalSupported: false,
        });
        const pdf = await loading.promise;
        for (let number = 1; number <= pdf.numPages; number++) {
          if (cancelled) return;
          const page = await pdf.getPage(number);
          if (cancelled) return;
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement("canvas");
          canvas.width = Math.ceil(viewport.width);
          canvas.height = Math.ceil(viewport.height);
          canvas.className = "h-auto w-full rounded-sm bg-white";
          canvas.setAttribute("role", "img");
          canvas.setAttribute(
            "aria-label",
            `Página ${number} de ${pdf.numPages} de la factura`,
          );
          rendering = page.render({ canvas, viewport });
          await rendering.promise;
          if (cancelled) return;
          container.appendChild(canvas);
          page.cleanup();
        }
        setReady(true);
      } catch {
        if (!cancelled) error.current();
      }
    }
    void render();
    return () => {
      cancelled = true;
      rendering?.cancel();
      void loading?.destroy();
      container.replaceChildren();
    };
  }, [bytes]);
  return (
    <div className="space-y-4">
      {!ready && <LoadingState label="Mostrando PDF…" />}
      <div
        ref={root}
        className="space-y-5"
        aria-label="Páginas de la factura"
      />
    </div>
  );
}
