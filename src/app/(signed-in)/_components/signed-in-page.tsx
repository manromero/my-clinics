"use client";
import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  useContext,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { Alert } from "@/lib/components/alert/alert";
import { LoadingState } from "@/lib/components/loading-state/loading-state";
import { PageContainer } from "@/lib/components/page-container/page-container";
import type { SessionContext } from "@/lib/supabase/session-context";
import { ConcealSignedInContent, SignedInOwner } from "./signed-in-context";
import { routeHref, type HistoryStatus } from "./history-navigation";
export const HistoryRestore = createContext<{
  status: HistoryStatus;
  pageRendered: (href: string, renderId: string, renderedAt: number) => void;
  retry: () => void;
} | null>(null);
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
  if (!history || history.status === "ready") return children;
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
