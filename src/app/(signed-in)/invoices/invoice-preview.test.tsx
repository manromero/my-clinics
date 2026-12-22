import { act, render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { InvoicePreview } from "./invoice-preview";

const getDocument = vi.hoisted(() => vi.fn());
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: {}, getDocument }));

it("stops a pending page and worker without reporting late failure on unmount", async () => {
  const pending = Promise.withResolvers<void>();
  const cancel = vi.fn();
  const destroy = vi.fn();
  const renderPage = vi.fn(() => ({ cancel, promise: pending.promise }));
  const page = {
    getViewport: () => ({ width: 10, height: 10 }),
    render: renderPage,
  };
  getDocument.mockReturnValueOnce({
    destroy,
    promise: Promise.resolve({ numPages: 1, getPage: async () => page }),
  });
  const onError = vi.fn();
  const view = render(
    <InvoicePreview bytes={new Uint8Array([1])} onError={onError} />,
  );
  await waitFor(() => expect(renderPage).toHaveBeenCalledOnce());
  view.unmount();
  expect(cancel).toHaveBeenCalledOnce();
  expect(destroy).toHaveBeenCalledOnce();
  await act(async () => pending.reject(new Error("cancelled")));
  expect(onError).not.toHaveBeenCalled();
});
