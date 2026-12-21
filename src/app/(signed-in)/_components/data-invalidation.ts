"use client";

import { destinations } from "@/lib/navigation";
import { readFence } from "./session-fence";

export const dataRevisionKey = "myclinics-data-revision";
export const invalidateInvoice = "myclinics-invalidate-invoice";

export function notifyDataChanged() {
  const generation = readFence()?.generation;
  if (!generation) return;
  try {
    localStorage.setItem(
      dataRevisionKey,
      JSON.stringify({ generation, revision: crypto.randomUUID() }),
    );
  } catch {
    /* Server Actions still invalidate native caches in this tab. */
  }
  window.dispatchEvent(new Event(dataRevisionKey));
}

function readChange() {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(dataRevisionKey) ?? "null",
    );
    if (
      value &&
      typeof value === "object" &&
      "generation" in value &&
      typeof value.generation === "string" &&
      "revision" in value &&
      typeof value.revision === "string" &&
      value.revision
    )
      return { generation: value.generation, revision: value.revision };
  } catch {
    // Missing or damaged storage cannot establish a change.
  }
}

// One queue per signed-in layout. Router transitions can be interrupted by
// navigation. Carry a concrete write forward until its destination settles.
export function createDataRefresh(
  eligible: () => boolean,
  refresh: () => void,
) {
  let revision: string | undefined;
  let invalidate: (() => void) | undefined;
  let changed = false;
  let historyTarget: string | undefined;
  let active: { href: string; change: boolean } | undefined;

  function drain() {
    if (!invalidate || active || document.hidden || !eligible()) return;
    if (!changed && historyTarget !== location.href) return;
    active = { href: location.href, change: changed };
    changed = false;
    historyTarget = undefined;
    refresh();
  }
  function settled() {
    if (active?.change && active.href !== location.href) changed = true;
    active = undefined;
    drain();
  }
  function observe() {
    const next = readChange();
    if (next && next.revision !== revision) {
      revision = next.revision;
      // Other sign-ins can also replace a template. Never reuse their
      // payloads. Re-read metadata under this tab's authorized session.
      if (
        next.generation === readFence()?.generation ||
        location.pathname === destinations.invoices.href
      ) {
        invalidate?.();
        changed = true;
        window.dispatchEvent(new Event(invalidateInvoice));
      }
    }
    drain();
  }
  function localWrite() {
    revision = readChange()?.revision;
    invalidate?.();
    window.dispatchEvent(new Event(invalidateInvoice));
  }
  function storage(event: StorageEvent) {
    if (event.key === dataRevisionKey) observe();
  }
  function start(clearEntries: () => void) {
    invalidate = clearEntries;
    revision = readChange()?.revision;
    window.addEventListener(dataRevisionKey, localWrite);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener(dataRevisionKey, localWrite);
      window.removeEventListener("storage", storage);
      invalidate = undefined;
      active = undefined;
      changed = false;
      historyTarget = undefined;
    };
  }
  function restore({ retry = false } = {}) {
    if (active?.href === location.href) {
      if (retry && eligible() && !document.hidden) refresh();
      return;
    }
    historyTarget = location.href;
    drain();
  }
  return { start, settled, observe, restore };
}
