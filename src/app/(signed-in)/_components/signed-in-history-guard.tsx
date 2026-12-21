"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { signedInDestination } from "@/lib/navigation";
import { Alert } from "@/lib/components/alert/alert";
import { Button } from "@/lib/components/button/button";
import { Dialog } from "@/lib/components/dialog/dialog";
import { LoadingState } from "@/lib/components/loading-state/loading-state";
import { PageContainer } from "@/lib/components/page-container/page-container";
import type { SessionContext } from "@/lib/supabase/session-context";
import { contextIsCurrent } from "./session-fence";
import { createSessionMonitor } from "./session-monitor";
import { isVisible, isTerminal, type SessionStatus } from "./session-lifecycle";
import {
  dataRevision,
  dataRevisionKey,
  notifyDataChanged,
} from "./data-invalidation";
import { ContinuityDrafts, DraftStore } from "./continuity-drafts";
import { createHistoryScroll } from "./history-scroll";

export { notifySignedOut } from "./session-monitor";
export const ConcealSignedInContent = createContext<() => void>(() => {});
export const PrefetchSignedInDestinations = createContext(false);
const SignedInOwner = createContext<{
  ownerId: string;
  context: SessionContext;
} | null>(null);

// A completed write may outlive its editor, but never notify a later sign-in.
export function useNotifyDataChanged() {
  const owner = useContext(SignedInOwner);
  return () => {
    if (!owner || contextIsCurrent(owner.context)) notifyDataChanged();
  };
}

type HistoryStatus = "loading" | "slow" | "retrying";
type HistoryTraversal = {
  href: string;
  startedAt: number;
  firstRender?: string;
  timeout?: number;
};
const HistoryRestore = createContext<{
  attempt: symbol | null;
  status: HistoryStatus;
  pageRendered: (href: string, renderId: string, renderedAt: number) => void;
  retry: () => void;
} | null>(null);
let beginHistoryRestore: (() => void) | undefined;

function routeHref(pathname: string, search: string) {
  return search ? `${pathname}?${search}` : pathname;
}
function currentHistoryHref() {
  const { pathname, searchParams } = new URL(window.location.href);
  return routeHref(pathname, searchParams.toString());
}

export function SignedInPage({
  ownerId,
  context,
  renderId,
  renderedAt,
  children,
}: {
  ownerId: string;
  context: SessionContext;
  renderId: string;
  renderedAt: number;
  children: ReactNode;
}) {
  const layout = useContext(SignedInOwner);
  const conceal = useContext(ConcealSignedInContent);
  const sameOwner =
    layout?.ownerId === ownerId &&
    layout.context.generation === context.generation;
  const history = useContext(HistoryRestore);
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useLayoutEffect(() => {
    if (!sameOwner) {
      conceal();
      window.location.reload();
    } else
      history?.pageRendered(routeHref(pathname, search), renderId, renderedAt);
  }, [sameOwner, conceal, history, pathname, search, renderId, renderedAt]);
  if (!sameOwner) return null;
  if (!history?.attempt) return children;
  return (
    <PageContainer as="main" className="flex-1">
      {history.status === "loading" ? (
        <LoadingState label="Cargando página…" variant="region" />
      ) : (
        <Alert
          data-history-recovery
          title="La página está tardando en cargar"
          announcement="polite"
          action={{
            label:
              history.status === "retrying" ? "Cargando página…" : "Reintentar",
            onClick: history.retry,
            pending: history.status === "retrying",
          }}
        >
          Puedes esperar o volver a intentarlo.
        </Alert>
      )}
    </PageContainer>
  );
}
function verifySignedInHistory(event: PopStateEvent) {
  if (!signedInDestination(window.location.pathname)) return;
  if (beginHistoryRestore) return beginHistoryRestore();
  event.stopImmediatePropagation();
  window.location.reload();
}

export function SignedInHistoryGuard({
  ownerId,
  context,
  children,
}: {
  ownerId: string;
  context: SessionContext;
  children: ReactNode;
}) {
  const [drafts] = useState(() => new DraftStore());
  const content = useRef<HTMLDivElement>(null);
  const concealed = useRef(false);
  const historyScroll = useRef<ReturnType<typeof createHistoryScroll>>(null);
  const entries = useRef(new Map<string, string>());
  const [session] = useState(() => createSessionMonitor(ownerId, context));
  const { refresh, replace } = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const traversal = useRef<HistoryTraversal | null>(null);
  const [attempt, setAttempt] = useState<symbol | null>(null);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>("loading");
  const [refreshing, startRefresh] = useTransition();
  const dataRefreshActive = useRef(false);
  const refreshKnownChanges = useRef<() => void>(null);
  useLayoutEffect(() => {
    dataRefreshActive.current = refreshing;
    if (!refreshing) refreshKnownChanges.current?.();
  });
  // Server authorization cannot inspect the browser's retired-generation fence.
  // Keep its private subtree unpainted until client activation accepts it.
  const [state, setState] = useState<SessionStatus>("checking");
  const visible = isVisible(state);

  const watchHistory = useCallback((pending: HistoryTraversal) => {
    window.clearTimeout(pending.timeout);
    pending.timeout = window.setTimeout(() => {
      if (traversal.current === pending && !concealed.current)
        setHistoryStatus("slow");
    }, 8000);
  }, []);
  const retryHistory = useCallback(() => {
    const pending = traversal.current;
    if (!pending || concealed.current || pending.href !== currentHistoryHref())
      return;
    setHistoryStatus("retrying");
    watchHistory(pending);
    if (pending.firstRender) startRefresh(refresh);
    else
      replace(
        `${window.location.pathname}${window.location.search}${window.location.hash}`,
        { scroll: false },
      );
  }, [refresh, replace, watchHistory]);
  const pageRendered = useCallback(
    (href: string, renderId: string, renderedAt: number) => {
      if (href !== currentHistoryHref() || concealed.current) return;
      const pending = traversal.current;
      const cached = entries.current.get(href) === renderId;
      if (pending) {
        // Reuse a known native Router Cache entry. A newly authorized server
        // commit also needs no second render. Unknown old entries refresh once.
        if (!cached && renderedAt < pending.startedAt && !pending.firstRender) {
          pending.firstRender = renderId;
          queueMicrotask(() => {
            if (traversal.current === pending && !concealed.current)
              startRefresh(refresh);
          });
          return;
        }
        if (pending.firstRender === renderId) return;
        if (cached && renderedAt < pending.startedAt) {
          queueMicrotask(() => {
            if (
              !concealed.current &&
              href === currentHistoryHref() &&
              !dataRefreshActive.current
            ) {
              dataRefreshActive.current = true;
              startRefresh(refresh);
            }
          });
        }
        window.clearTimeout(pending.timeout);
        traversal.current = null;
        setAttempt(null);
      }
      entries.current.delete(href);
      entries.current.set(href, renderId);
      // This bounds eligibility metadata; private RSC payloads remain managed
      // by Next's native in-memory cache. Entries expire with the session.
      if (entries.current.size > 32)
        entries.current.delete(entries.current.keys().next().value!);
    },
    [refresh],
  );

  useLayoutEffect(() => {
    const root = content.current!;
    const scroll = createHistoryScroll(root);
    historyScroll.current = scroll;
    let revision = dataRevision();
    let pendingDataChange = false;
    let focusedControl: HTMLElement | undefined;
    function refreshChangedData() {
      if (
        !pendingDataChange ||
        dataRefreshActive.current ||
        document.hidden ||
        !session.eligible()
      )
        return;
      pendingDataChange = false;
      dataRefreshActive.current = true;
      startRefresh(refresh);
    }
    function observeDataChange() {
      const next = dataRevision();
      if (next && next !== revision) {
        revision = next;
        pendingDataChange = true;
        entries.current.clear();
      }
      refreshChangedData();
    }
    refreshKnownChanges.current = refreshChangedData;
    function present(status: SessionStatus) {
      if (isTerminal(status)) {
        concealed.current = true;
        entries.current.clear();
        drafts.retire();
      }
      if (!isVisible(status)) {
        const active = document.activeElement;
        if (active instanceof HTMLElement && root.contains(active))
          focusedControl = active;
      } else if (focusedControl) {
        const focus = focusedControl;
        focusedControl = undefined;
        window.requestAnimationFrame(() => {
          if (session.eligible() && document.activeElement === document.body)
            focus.focus({ preventScroll: true });
        });
      }
      setState(status);
    }
    function protectConcealedDialog(event: KeyboardEvent) {
      if (event.key === "Escape" && !session.eligible()) event.preventDefault();
    }
    window.addEventListener("keydown", protectConcealedDialog, true);
    function storageChanged(event: StorageEvent) {
      if (event.key === dataRevisionKey) observeDataChange();
    }
    function onHistory() {
      window.clearTimeout(traversal.current?.timeout);
      scroll.begin();
      const pending = { href: currentHistoryHref(), startedAt: Date.now() };
      traversal.current = pending;
      watchHistory(pending);
      // Keep native Activity/cache boundaries intact for an eligible visited
      // entry, including unsaved input. A temporary loader would unmount it.
      if (!entries.current.has(pending.href) || !session.eligible()) {
        flushSync(() => {
          setHistoryStatus("loading");
          setAttempt(Symbol());
        });
      }
      if (!session.eligible()) session.returned();
    }
    const dataChanged = () => {
      revision = dataRevision();
      entries.current.clear();
    };
    window.addEventListener(dataRevisionKey, dataChanged);
    const stopSession = session.start({
      onStatus: present,
      onExpiry: () => entries.current.clear(),
      onReturn: observeDataChange,
    });
    beginHistoryRestore = onHistory;
    window.addEventListener("popstate", verifySignedInHistory, true);
    window.addEventListener("storage", storageChanged);
    return () => {
      if (beginHistoryRestore === onHistory) beginHistoryRestore = undefined;
      window.clearTimeout(traversal.current?.timeout);
      stopSession();
      traversal.current = null;
      historyScroll.current = null;
      refreshKnownChanges.current = null;
      window.removeEventListener("keydown", protectConcealedDialog, true);
      scroll.dispose();
      window.removeEventListener(dataRevisionKey, dataChanged);
      window.removeEventListener("storage", storageChanged);
    };
  }, [session, watchHistory, refresh, drafts]);
  useLayoutEffect(() => {
    if (!attempt) historyScroll.current?.restore(pathname, search);
  }, [attempt, pathname, search]);
  return (
    <ConcealSignedInContent value={session.retire}>
      {(state === "checking" || state === "retired") && (
        <PageContainer className="fixed inset-0 z-50 py-8">
          <LoadingState label="Comprobando sesión…" variant="region" />
        </PageContainer>
      )}
      {state === "unavailable" && (
        <PageContainer className="py-8">
          <Alert
            title="No se puede recuperar esta sesión"
            variant="error"
            announcement="assertive"
          >
            Cierra todas las pestañas de MyClinics. Si el problema continúa,
            borra los datos de este sitio en la configuración del navegador y
            vuelve a iniciar sesión. No se han restaurado datos privados.
          </Alert>
        </PageContainer>
      )}
      {state === "failed" && (
        <Dialog
          open
          dismissible={false}
          onOpenChange={() => {}}
          size="sm"
          title="No se pudo comprobar la sesión"
          actions={<Button onClick={session.returned}>Reintentar</Button>}
        >
          <p>Vuelve a intentarlo para acceder a tus datos.</p>
        </Dialog>
      )}
      <div
        ref={content}
        className={
          isTerminal(state)
            ? "hidden"
            : `flex min-h-dvh flex-col ${!visible ? "[&_dialog]:invisible [&_dialog::backdrop]:invisible" : ""}`
        }
        aria-hidden={!visible}
        inert={!visible}
        style={
          visible ? undefined : { visibility: "hidden", pointerEvents: "none" }
        }
      >
        {state === "notice" && (
          <PageContainer className="py-4">
            <Alert
              title="No se pudo comprobar la sesión"
              announcement="polite"
              action={{ label: "Reintentar", onClick: session.returned }}
            >
              Puedes seguir trabajando. Vuelve a intentarlo cuando tengas
              conexión.
            </Alert>
          </PageContainer>
        )}
        <SignedInOwner value={{ ownerId, context }}>
          <HistoryRestore
            value={{
              attempt,
              status: historyStatus,
              pageRendered,
              retry: retryHistory,
            }}
          >
            <ContinuityDrafts
              value={{
                store: drafts,
                scope: routeHref(pathname, search),
              }}
            >
              <PrefetchSignedInDestinations value={visible}>
                {!isTerminal(state) && children}
              </PrefetchSignedInDestinations>
            </ContinuityDrafts>
          </HistoryRestore>
        </SignedInOwner>
      </div>
    </ConcealSignedInContent>
  );
}
