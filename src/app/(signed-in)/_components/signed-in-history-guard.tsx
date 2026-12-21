"use client";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Alert } from "@/lib/components/alert/alert";
import { Button } from "@/lib/components/button/button";
import { Dialog } from "@/lib/components/dialog/dialog";
import { LoadingState } from "@/lib/components/loading-state/loading-state";
import { PageContainer } from "@/lib/components/page-container/page-container";
import type { SessionContext } from "@/lib/supabase/session-context";
import { createSessionMonitor } from "./session-monitor";
import { isVisible, isTerminal, type SessionStatus } from "./session-lifecycle";
import { ContinuityDrafts, DraftStore } from "./continuity-drafts";
import {
  SignedInOwner,
  ConcealSignedInContent,
  PrefetchSignedInDestinations,
} from "./signed-in-context";
import { HistoryRestore } from "./signed-in-page";
import {
  createHistoryNavigation,
  routeHref,
  type HistoryStatus,
} from "./history-navigation";
import { createDataRefresh } from "./data-invalidation";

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
  const [session] = useState(() => createSessionMonitor(ownerId, context));
  const { refresh, replace } = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();

  const [status, setStatus] = useState<HistoryStatus>("ready");
  const [refreshing, startRefresh] = useTransition();
  // The layout is keyed by generation. Keep one scheduler across route commits.
  const [data] = useState(() =>
    createDataRefresh(session.eligible, () => startRefresh(refresh)),
  );
  const [history] = useState(() =>
    createHistoryNavigation({ session, data, replace, setStatus }),
  );
  useLayoutEffect(() => {
    if (!refreshing) data.settled();
  }, [data, refreshing]);
  // Server authorization cannot inspect the browser's retired-generation fence.
  // Keep its private subtree unpainted until client activation accepts it.
  const [state, setState] = useState<SessionStatus>("checking");
  const visible = isVisible(state);

  useLayoutEffect(() => {
    const root = content.current!;
    const stopHistory = history.start(root);
    let focusFrame: number | undefined;
    let focusedControl: HTMLElement | undefined;
    function present(status: SessionStatus) {
      if (isTerminal(status)) {
        stopHistory();
        drafts.retire();
      }
      if (!isVisible(status)) {
        if (focusFrame !== undefined) window.cancelAnimationFrame(focusFrame);
        const active = document.activeElement;
        if (active instanceof HTMLElement && root.contains(active))
          focusedControl = active;
      } else if (focusedControl) {
        const focus = focusedControl;
        focusedControl = undefined;
        focusFrame = window.requestAnimationFrame(() => {
          if (
            session.eligible() &&
            focus.isConnected &&
            document.activeElement === document.body
          )
            focus.focus({ preventScroll: true });
        });
      }
      setState(status);
    }
    function protectConcealedDialog(event: KeyboardEvent) {
      if (event.key === "Escape" && !session.eligible()) event.preventDefault();
    }
    window.addEventListener("keydown", protectConcealedDialog, true);

    const stopSession = session.start({
      onStatus: present,
      onExpiry: history.invalidate,
      onReturn: data.observe,
    });
    return () => {
      if (focusFrame !== undefined) window.cancelAnimationFrame(focusFrame);
      stopSession();
      stopHistory();
      window.removeEventListener("keydown", protectConcealedDialog, true);
    };
  }, [history, data, session, drafts]);
  useLayoutEffect(() => {
    if (status === "ready" && visible) history.restoreScroll();
  });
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
              status,
              pageRendered: history.pageRendered,
              retry: history.retry,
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
