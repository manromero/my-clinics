import { flushSync } from "react-dom";
import { signedInDestination } from "@/lib/navigation";
import { createHistoryScroll } from "./history-scroll";
import type { createDataRefresh } from "./data-invalidation";
import type { createSessionMonitor } from "./session-monitor";

export type HistoryStatus = "ready" | "loading" | "slow" | "retrying";
type Traversal = { href: string; startedAt: number; waitingFor?: string };
type Options = {
  session: Pick<
    ReturnType<typeof createSessionMonitor>,
    "eligible" | "returned"
  >;
  data: ReturnType<typeof createDataRefresh>;
  replace: (href: string, options: { scroll: false }) => void;
  setStatus: (status: HistoryStatus) => void;
};

export function routeHref(pathname: string, search: string) {
  return search ? `${pathname}?${search}` : pathname;
}
function currentHref() {
  const { pathname, searchParams } = new URL(location.href);
  return routeHref(pathname, searchParams.toString());
}

// Only render identities live here. Next owns private payloads and prefetch.
export function createHistoryNavigation({
  session,
  data,
  replace,
  setStatus,
}: Options) {
  const entries = new Map<string, string>();
  let scroll: ReturnType<typeof createHistoryScroll> | undefined;
  let pending: Traversal | undefined;
  let timer: number | undefined;
  let current: string | undefined;
  let traversal: Traversal | undefined;

  function invalidate() {
    entries.clear();
  }
  function watch(target: Traversal) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (pending === target && target.href === currentHref())
        setStatus("slow");
    }, 8000);
  }
  function retry() {
    if (!pending || pending.href !== currentHref() || !session.eligible())
      return;
    setStatus("retrying");
    watch(pending);
    if (pending.waitingFor) data.restore({ retry: true });
    else
      replace(location.pathname + location.search + location.hash, {
        scroll: false,
      });
  }
  function refresh(target: Traversal) {
    queueMicrotask(() => {
      if (traversal === target && target.href === currentHref()) data.restore();
    });
  }
  function finish() {
    window.clearTimeout(timer);
    pending = undefined;
    setStatus("ready");
    // A streamed page can finish without re-rendering the already ready layout.
    restoreScroll();
  }
  function pageRendered(href: string, renderId: string, renderedAt: number) {
    if (href !== currentHref()) return;
    // During traversal the URL can change while the outgoing page is still mounted.
    if (
      pending?.href === href &&
      current !== undefined &&
      href !== current &&
      entries.get(current) === renderId
    )
      return;
    current = href;
    if (pending) {
      if (pending.href !== href) {
        // A link or redirect superseded the outstanding history request.
        traversal = undefined;
        scroll?.cancel();
      } else if (renderedAt < pending.startedAt) {
        if (pending.waitingFor === renderId) return;
        if (!pending.waitingFor) {
          refresh(pending);
          if (entries.get(href) !== renderId) {
            pending.waitingFor = renderId;
            return;
          }
        }
      }
      finish();
    }
    entries.delete(href);
    entries.set(href, renderId);
    if (entries.size > 32) entries.delete(entries.keys().next().value!);
  }
  function onHistory() {
    if (!signedInDestination(location.pathname)) return;
    const href = currentHref();
    // A resumed document may deliver popstate for the page it already owns.
    // Leave that subtree intact behind the monitor’s blocking check.
    if (href === current && !session.eligible()) {
      session.returned();
      return;
    }
    // Reversing an unfinished traversal can return to the last rendered URL
    // while the router is still loading a different destination.
    const sameUrl = href === current && !pending;
    scroll?.begin();
    pending = traversal = { href, startedAt: Date.now() };
    watch(pending);
    const eligible = session.eligible();
    if (eligible && entries.has(href)) {
      // Same-URL traversal may not produce a React commit.
      if (sameUrl) {
        refresh(pending);
        finish();
      } else setStatus("ready");
    } else {
      flushSync(() => setStatus("loading"));
      if (!eligible) session.returned();
    }
  }
  function restoreScroll() {
    if (!pending && current === currentHref() && session.eligible())
      scroll?.restore(
        location.pathname,
        new URLSearchParams(location.search).toString(),
      );
  }
  function start(root: HTMLElement) {
    scroll = createHistoryScroll(root);
    const stopData = data.start(invalidate);
    window.addEventListener("popstate", onHistory, true);
    return () => {
      window.removeEventListener("popstate", onHistory, true);
      window.clearTimeout(timer);
      scroll?.dispose();
      scroll = undefined;
      pending = traversal = undefined;
      invalidate();
      stopData();
    };
  }
  return { start, pageRendered, retry, restoreScroll, invalidate };
}
