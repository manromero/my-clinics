import { destinations, monthlyHref } from "@/lib/navigation";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ActionLink } from "@/lib/components/action-link/action-link";
import { DestinationLoading } from "../_components/destination-loading";
import { MonthlyScopeFilters } from "@/lib/components/monthly-scope-filters/monthly-scope-filters";
import { PageContainer } from "@/lib/components/page-container/page-container";
import { PageHeader } from "@/lib/components/page-header/page-header";
import {
  monthName,
  monthlyPeriodFromQuery,
  monthlyPeriodParams,
  hasCanonicalScope,
  type MonthlyPeriod,
  type MonthlyQuery,
} from "@/lib/monthly-scope/monthly-scope";
import { requireSupabaseSession } from "@/lib/supabase/session";
import { SignedInPage } from "../_components/signed-in-history-guard";
import { LoadError } from "../_components/load-error";
import { SummaryResults } from "./_components/summary-results";
import { readMonthlyActivity } from "@/lib/monthly-scope/read-monthly-activity";

export const metadata: Metadata = {
  title: "Resumen mensual | MyClinics",
  robots: { index: false },
};

async function SavedSummary({
  query,
  period,
}: {
  query: MonthlyQuery;
  period: MonthlyPeriod;
}) {
  const { client } = await requireSupabaseSession();
  const result = await readMonthlyActivity(client, period, query.clinic);
  if (!result.ok) {
    return (
      <>
        <PageHeader title="Resumen mensual" />
        <LoadError
          title="No se pudo cargar el resumen"
          pendingLabel="Cargando resumen…"
        >
          Vuelve a intentarlo para consultar los totales del periodo.
        </LoadError>
      </>
    );
  }

  const { scope, clinicOptions } = result.data;
  const { year } = monthlyPeriodParams(scope);
  if (!hasCanonicalScope(query, scope) || query.page !== undefined) {
    redirect(monthlyHref(destinations.summary.href, scope));
  }

  const clinic = clinicOptions.find(({ id }) => id === scope.clinicId);
  return (
    <>
      <div className="grid items-end gap-6 rounded-2xl bg-surface-container-lowest p-5 sm:p-7 xl:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <PageHeader
            title="Resumen mensual"
            className="[&_h1]:sm:text-headline"
            metadata={
              <p role="status">
                <span className="inline-block first-letter:uppercase">
                  {monthName(scope.month)} de {year}
                </span>
                {" · "}
                {clinic ? clinic.name : "Todas las clínicas"}
                {clinic && !clinic.active && " (inactiva)"}
              </p>
            }
          />
          <ActionLink
            href={monthlyHref(destinations.activity.href, scope)}
            variant="secondary"
          >
            Ver actividad del periodo
          </ActionLink>
        </div>
        <MonthlyScopeFilters
          path={destinations.summary.href}
          label="Filtros del resumen"
          scope={scope}
          clinicOptions={clinicOptions}
        />
      </div>
      <SummaryResults data={result.data} />
    </>
  );
}

export default async function SummaryPage({
  searchParams,
}: PageProps<"/summary">) {
  const { user, context } = await requireSupabaseSession();
  const query = await searchParams;
  const period = monthlyPeriodFromQuery(query);
  const loadKey = JSON.stringify([period.year, period.month, query.clinic]);

  return (
    <SignedInPage
      ownerId={user.id}
      context={context}
      renderedAt={context.verifiedAt}
      renderId={crypto.randomUUID()}
    >
      <PageContainer as="main" className="flex-1 space-y-8 sm:space-y-10">
        <Suspense
          key={loadKey}
          fallback={<DestinationLoading label="Cargando resumen…" />}
        >
          <SavedSummary query={query} period={period} />
        </Suspense>
      </PageContainer>
    </SignedInPage>
  );
}
