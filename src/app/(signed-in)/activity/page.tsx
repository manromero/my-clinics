import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ActionLink } from "@/lib/components/action-link/action-link";
import { DestinationLoading } from "../_components/destination-loading";
import { PageContainer } from "@/lib/components/page-container/page-container";
import { PageHeader } from "@/lib/components/page-header/page-header";
import { requireSupabaseSession } from "@/lib/supabase/session";
import { SignedInPage } from "../_components/signed-in-history-guard";
import { MonthlyScopeFilters } from "@/lib/components/monthly-scope-filters/monthly-scope-filters";
import { LoadError } from "../_components/load-error";
import { ActivityPageLinks } from "./_components/activity-page-links";
import { SavedActivityResults } from "./_components/saved-activity-results";
import type { ActivityDraft } from "./_lib/activity-entry";
import {
  monthKey,
  monthName,
  monthlyPeriodFromQuery,
  monthlyPeriodParams,
  monthlyScopeParams,
  type MonthlyPeriod,
  type MonthlyQuery,
} from "@/lib/monthly-scope/monthly-scope";
import { readActivity } from "./_lib/read-activity";
import { deleteActivity, saveActivity } from "./_lib/write-activity";

export const metadata: Metadata = {
  title: "Actividad mensual | MyClinics",
  robots: { index: false },
};

async function SavedActivity({
  query,
  period,
  ownerId,
}: {
  query: MonthlyQuery;
  period: MonthlyPeriod;
  ownerId: string;
}) {
  const data = await readActivity(period, query.clinic, query.page);
  if (!data) {
    return (
      <>
        <PageHeader title="Actividad mensual" />
        <LoadError
          title="No se pudo cargar la actividad"
          pendingLabel="Cargando actividad…"
        >
          Vuelve a intentarlo para consultar los registros del periodo.
        </LoadError>
      </>
    );
  }

  const { scope, clinicOptions, page, pageCount, lastEntered } = data;
  const { year, month } = monthlyPeriodParams(scope);
  const pageParam = page === 1 ? undefined : String(page);
  if (
    query.year !== year ||
    query.month !== month ||
    query.clinic !== (scope.clinicId ?? undefined) ||
    query.page !== pageParam ||
    query.preview !== undefined
  ) {
    const canonical = monthlyScopeParams(scope);
    redirect(`/activity?${canonical}${pageParam ? `&page=${pageParam}` : ""}`);
  }

  const selectedMonth = monthKey(scope);
  async function saveActivityAction(draft: ActivityDraft, id?: string) {
    "use server";
    const result = await saveActivity(
      id === undefined ? { month: selectedMonth } : { id },
      ownerId,
      draft,
    );
    if (result === "saved") {
      revalidatePath("/activity");
      revalidatePath("/summary");
    }
    return result;
  }

  async function deleteActivityAction(id: string) {
    "use server";
    const result = await deleteActivity(id, ownerId);
    if (result === "saved") {
      revalidatePath("/activity");
      revalidatePath("/summary");
    }
    return result;
  }

  const clinic = clinicOptions.find(({ id }) => id === scope.clinicId);
  return (
    <>
      <div className="grid items-end gap-6 xl:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <PageHeader
            title="Actividad mensual"
            metadata={
              <p role="status">
                <span className="inline-block first-letter:uppercase">
                  {monthName(scope.month)} de {scope.year}
                </span>
                {" · "}
                {clinic ? clinic.name : "Todas las clínicas"}
                {clinic && !clinic.active && " (inactiva)"}
              </p>
            }
          />
          <ActionLink
            href={`/summary?${monthlyScopeParams(scope)}`}
            variant="secondary"
          >
            Ver resumen del periodo
          </ActionLink>
        </div>
        <MonthlyScopeFilters
          path="/activity"
          label="Filtros de actividad"
          scope={scope}
          clinicOptions={clinicOptions}
        />
      </div>
      <SavedActivityResults
        data={data}
        ownerId={ownerId}
        lastEntered={lastEntered}
        saveActivityAction={saveActivityAction}
        deleteActivityAction={deleteActivityAction}
        pagination={
          pageCount > 1 && (
            <ActivityPageLinks
              scope={scope}
              page={page}
              pageCount={pageCount}
            />
          )
        }
      />
    </>
  );
}

export default async function ActivityPage({
  searchParams,
}: PageProps<"/activity">) {
  const { user, context } = await requireSupabaseSession();
  const query = await searchParams;
  const period = monthlyPeriodFromQuery(query);
  const loadKey = JSON.stringify([
    period.year,
    period.month,
    query.clinic,
    query.page,
  ]);

  return (
    <SignedInPage
      ownerId={user.id}
      context={context}
      renderedAt={context.verifiedAt}
      renderId={crypto.randomUUID()}
    >
      <PageContainer as="main" className="flex-1 space-y-8">
        <Suspense
          key={loadKey}
          fallback={<DestinationLoading label="Cargando actividad…" />}
        >
          <SavedActivity query={query} period={period} ownerId={user.id} />
        </Suspense>
      </PageContainer>
    </SignedInPage>
  );
}
