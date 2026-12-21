"use client";

import { useSearchParams, usePathname } from "next/navigation";
import { useContext, useState, useTransition, type ReactNode } from "react";
import type {
  MonthlyPeriod,
  MonthlyScope,
} from "@/lib/monthly-scope/monthly-scope";
import {
  destinations,
  monthlyNavigationHrefs,
  navigationScope,
  signedInDestination,
  signedInPaths,
} from "@/lib/navigation";
import { AppFooter } from "@/lib/components/app-footer/app-footer";
import { AppHeader } from "@/lib/components/app-header/app-header";
import { notifySignedOut } from "./session-monitor";
import { signOut } from "../sign-out";
import {
  ConcealSignedInContent,
  PrefetchSignedInDestinations,
} from "./signed-in-context";

export function SignedInShell({
  displayName,
  email,
  defaultPeriod,
  children,
}: {
  displayName: string;
  email?: string;
  defaultPeriod: MonthlyPeriod;
  children: ReactNode;
}) {
  const current = signedInDestination(usePathname());
  const query = useSearchParams();
  const [lastScope, setLastScope] = useState<MonthlyScope>({
    ...defaultPeriod,
    clinicId: null,
  });
  const scope = current?.monthly
    ? navigationScope(query, defaultPeriod)
    : lastScope;
  if (
    scope.year !== lastScope.year ||
    scope.month !== lastScope.month ||
    scope.clinicId !== lastScope.clinicId
  ) {
    setLastScope(scope);
  }
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const conceal = useContext(ConcealSignedInContent);
  const prefetch = useContext(PrefetchSignedInDestinations);

  return (
    <>
      <AppHeader
        variant="signed-in"
        prefetch={prefetch}
        currentHref={current?.href}
        hrefs={monthlyNavigationHrefs(scope)}
        availableDestinations={signedInPaths}
        account={{
          identity: { displayName, email },
          signOutPending: pending,
          signOutError: error,
          onSignOut: () => {
            startTransition(async () => {
              const error = await signOut();
              if (error) {
                setError(error);
                return;
              }
              conceal();
              notifySignedOut();
              window.location.replace("/login");
            });
          },
        }}
      />
      <div className="flex flex-1 flex-col">{children}</div>
      <AppFooter
        identity="MyClinics"
        metadata={
          current === destinations.summary
            ? undefined
            : "Entorno de desarrollo · Datos sintéticos"
        }
      />
    </>
  );
}
