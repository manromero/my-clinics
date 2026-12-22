"use client";

import {
  parseSessionMarker,
  sessionMarkerName,
  type SessionContext,
} from "@/lib/supabase/session-context";
import {
  acceptContext,
  contextIsCurrent,
  invalidateContext,
  readFence,
  sessionFenceKey,
} from "./session-fence";
import {
  canReuseSession,
  isTerminal,
  isVisible,
  transitionSession,
  type SessionEvent,
  type SessionState,
  type SessionStatus,
} from "./session-lifecycle";

function observation() {
  const marker = document.cookie
    .split("; ")
    .find((value) => value.startsWith(`${sessionMarkerName}=`))
    ?.slice(sessionMarkerName.length + 1);
  return { marker: parseSessionMarker(marker), now: Date.now() };
}

function openAccountChannel() {
  if (typeof BroadcastChannel !== "undefined")
    return new BroadcastChannel("myclinics-account");
}
export function notifySignedOut() {
  invalidateContext();
  const channel = openAccountChannel();
  channel?.postMessage("signed-out");
  channel?.close();
}

async function verify(
  ownerId: string,
  generation: string,
  signal: AbortSignal,
) {
  try {
    const response = await fetch("/auth/session", {
      cache: "no-store",
      headers: {
        "X-MyClinics-Owner": ownerId,
        "X-MyClinics-Session": generation,
      },
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (response.status === 409) return "retire";
    if (response.status !== 204) return "failure";
    const expiresAt = Number(response.headers.get("X-MyClinics-Expires"));
    const verifiedAt = Number(response.headers.get("X-MyClinics-Verified"));
    if (
      !Number.isSafeInteger(expiresAt) ||
      expiresAt <= 0 ||
      !Number.isSafeInteger(verifiedAt) ||
      verifiedAt <= 0
    )
      return "failure";
    return { generation, expiresAt, verifiedAt };
  } catch {
    return "failure";
  }
}

type Handlers = {
  onStatus: (status: SessionStatus) => void;
  onExpiry: () => void;
  onReturn: () => void;
};

// The layout is keyed by generation. Keep the latest accepted renewal across
// effect restarts, and let child layout effects retire it even before activation.
export function createSessionMonitor(ownerId: string, context: SessionContext) {
  let state: SessionState = { context, status: "hydrating", pending: false };
  let check: AbortController | undefined;
  let expiry: number | undefined;
  let redirecting = false;
  let callbacks: Handlers | undefined;

  function eligible() {
    return (
      canReuseSession(state, observation()) && contextIsCurrent(state.context)
    );
  }

  function reload() {
    if (redirecting || document.hidden) return;
    redirecting = true;
    window.location.reload();
  }

  function scheduleExpiry() {
    window.clearTimeout(expiry);
    expiry = window.setTimeout(
      () => {
        callbacks?.onExpiry();
        apply({ type: "expire", hidden: document.hidden });
      },
      Math.max(
        0,
        Math.min(state.context.expiresAt * 1000 - Date.now(), 2147483647),
      ),
    );
  }

  function apply(event: SessionEvent) {
    const previous = state;
    state = transitionSession(state, event);
    if (state.context !== previous.context && !acceptContext(state.context))
      state = transitionSession(state, { type: "unavailable" });

    if (isTerminal(state.status)) {
      window.clearTimeout(expiry);
      if (state.status === "retired") invalidateContext(context.generation);
    } else if (
      event.type === "activate" ||
      state.context !== previous.context
    ) {
      if (isVisible(state.status)) scheduleExpiry();
    }
    if (!state.pending) {
      check?.abort();
      check = undefined;
    }
    if (event.type === "activate") {
      // Let the first layout commit finish before publishing. A suspension
      // or sign-out in the meantime must win over the initial reveal.
      const active = callbacks;
      queueMicrotask(() => {
        if (callbacks === active) active?.onStatus(state.status);
      });
    } else callbacks?.onStatus(state.status);
    if (state.pending && !check && !document.hidden) {
      check = new AbortController();
      void runCheck(check);
    }
  }

  function current() {
    if (isTerminal(state.status)) return false;
    if (contextIsCurrent(state.context)) return true;
    if (readFence()) {
      apply({ type: "retire" });
      reload();
    } else apply({ type: "unavailable" });
    return false;
  }

  async function runCheck(request: AbortController) {
    const result = await verify(ownerId, context.generation, request.signal);
    // A suspended document can resume with another request for the same
    // generation. Ignore the earlier response even if fetch ignored abort.
    if (request !== check || !current()) return;
    check = undefined;
    if (typeof result === "string") apply({ type: result, ...observation() });
    else apply({ type: "renew", context: result, ...observation() });
    if (state.status === "retired") reload();
    else if (state.status === "visible") callbacks?.onReturn();
  }

  function returned() {
    if (document.hidden) return;
    if (state.status === "retired") return reload();
    if (!current()) return;
    apply({ type: "return", ...observation() });
    callbacks?.onReturn();
  }
  function suspend() {
    apply({ type: "suspend" });
  }
  function restored(event: PageTransitionEvent) {
    if (!event.persisted) return;
    // A resume event can already have started the blocking return check.
    if (state.status !== "checking") suspend();
    returned();
  }
  function accountChanged(event: MessageEvent) {
    if (event.data === "signed-out" && !isTerminal(state.status)) {
      apply({ type: "retire" });
      reload();
    }
  }
  function storageChanged(event: StorageEvent) {
    if (event.key === sessionFenceKey || event.key === null) current();
  }

  function start(handlers: Handlers) {
    callbacks = handlers;
    const channel = openAccountChannel();
    channel?.addEventListener("message", accountChanged);
    window.addEventListener("pagehide", suspend);
    window.addEventListener("pageshow", restored);
    // Blur alone can be a visible split-screen window.
    window.addEventListener("focus", returned);
    document.addEventListener("visibilitychange", returned);
    document.addEventListener("freeze", suspend);
    document.addEventListener("resume", returned);
    window.addEventListener("online", returned);
    window.addEventListener("storage", storageChanged);
    if (isTerminal(state.status)) handlers.onStatus(state.status);
    else if (state.status === "hydrating" && !acceptContext(state.context))
      apply({ type: "unavailable" });
    else if (current()) apply({ type: "activate", ...observation() });

    return () => {
      callbacks = undefined;
      window.clearTimeout(expiry);
      check?.abort();
      check = undefined;
      channel?.removeEventListener("message", accountChanged);
      channel?.close();
      window.removeEventListener("pagehide", suspend);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("focus", returned);
      document.removeEventListener("visibilitychange", returned);
      document.removeEventListener("freeze", suspend);
      document.removeEventListener("resume", returned);
      window.removeEventListener("online", returned);
      window.removeEventListener("storage", storageChanged);
    };
  }
  return { eligible, returned, start, retire: () => apply({ type: "retire" }) };
}
