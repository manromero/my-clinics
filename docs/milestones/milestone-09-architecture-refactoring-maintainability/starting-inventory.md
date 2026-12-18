# Milestone 09 starting inventory

This is a snapshot for [Tasks 05 and 21](readme.md#submilestones-and-task-index).
Follow the [architecture guide](../../architecture.md) for new work.

## Comparable scope

At `d86f682` the tracked `src` tree matches `7f8a0b0`. Both have **110
application files, 9,948 lines and 55 test files**, with no application
import cycles. Count newlines in tracked `src/**/*.ts` and `.tsx` files,
including `src/proxy.ts` and shared UI. Count `*.test.ts(x)` separately.
Exclude the entire `src/app/components` catalogue, generated
`database.types.ts` and `pdf-fixtures.ts` from application counts.

There are **320 distinct directed file pairs** within that application set.
Resolve relative paths and `@/` against `src`, including extensionless
imports, re-exports, type references and literal dynamic imports. Count a
pair once even if multiple names are imported. Dropping explicit type-only
edges leaves 291 pairs. External packages, CSS and files outside the set
do not contribute. The graph measures source dependencies, not bundle size.

## Import inventory for Task 05

Paths start at `src/`. In this table `S/` expands to `app/(signed-in)/`.
The first seven edges are value imports. The last two import only a type
but tie save contracts to a React file.

| Source                              | Target                                          | Reason today                                            | Removal owner |
| ----------------------------------- | ----------------------------------------------- | ------------------------------------------------------- | ------------- |
| `lib/clinics/clinic.ts`             | `lib/components/decimal-input/parse-decimal.ts` | Clinic percentage parsing depends on UI internals       | 07            |
| `S/activity/_lib/activity-entry.ts` | `lib/components/decimal-input/parse-decimal.ts` | Activity amount parsing depends on UI internals         | 07            |
| `S/invoices/invoice-contracts.ts`   | `lib/components/decimal-input/parse-decimal.ts` | Invoice gross parsing depends on UI internals           | 07            |
| `app/login/page.tsx`                | `S/activity/_lib/activity-view.ts`              | Signed-in redirect uses a private Activity URL builder  | 10            |
| `app/auth/callback/route.ts`        | `S/activity/_lib/activity-view.ts`              | Successful OAuth callback uses the same private builder | 10            |
| `S/_components/signed-in-shell.tsx` | `S/clinics/sign-out.ts`                         | Shared shell calls a Clinics-owned sign-out action      | 10            |
| `S/invoices/page.tsx`               | `S/clinics/list-clinics.ts`                     | Invoice selection calls another route's query           | 11            |
| `S/clinics/clinic-write.ts`         | `S/clinics/clinic-template-field.tsx`           | Save result borrows `TemplateIntent` from the field     | 11            |
| `S/clinics/template-save.ts`        | `S/clinics/clinic-template-field.tsx`           | Retry and upload logic borrow `TemplateIntent`          | 11            |

No production library import targets a route. A screen using the parent
group's shared drafts is valid. The shell importing a child route is not.
No client value path to a `server-only` marker was found when stopping at
`"use server"` entry points. This check cannot prove runtime authorization.

**Mechanical checks.** Task 05 can compare exact source, target and rule,
detect cycles, forbidden directions, stale exceptions, retired imports and
recognizable runtime markers through re-exports. Reconcile this snapshot
after Tasks 03–04. Keep type edges visible for ownership and separate from
runtime reachability. Current strict type checking, lint and formatting
do not enforce the whole graph.

**Review.** Decide whether a rule is pure, a type belongs to a feature,
a component deserves extraction or an adapter reduces coupling. Check
authorization, data precision, dynamic loading, real caller behavior and
test fidelity in context. File size alone cannot answer those questions.

## Migration map

Use the [task index](readme.md#submilestones-and-task-index) for scope and
dependencies. These observations identify starting points, not completed fixes.

| Task | What to revisit                                                                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 02   | Journey coverage is scattered. The Node template chain reaches an extensionless `pdf-contract` import through `pdf-validation.ts`.                                              |
| 03   | `use-invoice-pdf.ts` can reuse stale output after A → B → A. A saved filename can mask rejection recovery in `clinic-template-field.tsx`.                                       |
| 04   | `list-clinics.ts` reads clinics, associations and save metadata without exhausting capped pages.                                                                                |
| 05   | The import exceptions above lack automated enforcement.                                                                                                                         |
| 06   | `lib/supabase/auth-flow.test.ts` covers Activity pagination and writes alongside session rotation. Check clinic mocks against the live save path.                               |
| 07   | Decimal parsing lives under UI. Activity and invoices duplicate calendar checks and conversions.                                                                                |
| 08   | `list-clinics.ts` overrides SDK types and `read-summary.ts` collapses different failures to `null`.                                                                             |
| 09   | Field wiring repeats in TextInput, DateInput and Select, and three routes own similar load errors.                                                                              |
| 10   | Destination lists and active-route checks diverge across the shell, history guard, navigation and Proxy.                                                                        |
| 11   | `clinic-creation.tsx` and `clinic-list.tsx` still pass `create-clinic.ts` and `update-clinic.ts` callbacks while `templatePersistence` selects the atomic path.                 |
| 12   | `clinic-form.tsx` mixes demo switches, draft state, cleanup and form feedback.                                                                                                  |
| 13   | Activity rules and operations live in route `_lib`. `activity-list.tsx` indexes amounts by position.                                                                            |
| 14   | `summary-view.ts` imports generated `Json` from `lib/supabase/database.types.ts` and decodes groups alongside view construction. Chart logic lives in `summary-comparison.tsx`. |
| 15   | `lib/templates/infrastructure.ts` combines RPCs, private reads, validation and cleanup.                                                                                         |
| 16   | `pdf-validation.ts` embeds a worker program. `fill-invoice-pdf.ts` combines placement, fonts and flattening.                                                                    |
| 17   | `invoice-contracts.ts` and `use-invoice-pdf.ts` couple input snapshots to generation and readiness.                                                                             |
| 18   | Forms construct string keys for `continuity-drafts.tsx` and retain operation state alongside edits.                                                                             |
| 19   | `signed-in-history-guard.tsx` combines session decisions, timers and browser events.                                                                                            |
| 20   | The same guard also coordinates restoration, refresh and invalidation with `history-scroll.ts` and `data-invalidation.ts`.                                                      |
| 21   | Compare the graph, remaining exceptions and change paths below with the delivered tree.                                                                                         |

## Design exercises for Task 21

These are hypothetical changes only. Route paths below are relative to
`src/app/(signed-in)`. Test files named alongside an implementation are
colocated today. New behavior would need additional coverage.

### Settings

`src/lib/components/main-navigation/main-navigation.tsx` already lists
`/settings`. Read its availability filter and the header props before
adding a protected `settings/page.tsx`. Today this requires changing
`_components/signed-in-shell.tsx` for availability and active state,
`_components/signed-in-history-guard.tsx` for history recognition and
`src/proxy.ts` for the static matcher. Use `src/lib/supabase/session.ts`
for authorization. After Task 10 compare that spread with a shared
destination definition plus the matcher.

Extend `main-navigation.test.tsx`, `signed-in-shell.test.tsx` and
`signed-in-history-guard.test.tsx`. Add matcher coverage and verify direct
signed-out access, active navigation and monthly scope on return.

### Configurable Activity IRPF

A future settings operation would own the verified user's default.
Trace `activity/_lib/activity-entry.ts` (1,500 basis points) through
`activity/_components/activity-form.tsx` for previews. Change the creation
default in `supabase/schemas/30-activity.sql` (currently 15) at the same
time. Inspect `activity/_lib/write-activity.ts` and `read-activity.ts`
to preserve the server-owned applied rate on edits. Revisit fixed labels
in `activity/_components/activity-list.tsx` and
`src/lib/monthly-measures/monthly-measures.ts` for mixed rates.
Leave `invoices/invoice-contracts.ts` fixed at 15%.

Extend `activity-entry.test.ts`, `supabase/tests/30-activity.sql` and
`monthly-measures.test.ts` for changed defaults, old rows, signed totals
and labels. Check `invoices/invoice-contracts.test.ts` for independence
and add a cross-account settings case.

### Annual reporting

Trace `summary/_lib/read-summary.ts` and `summary-view.ts` back through
`src/lib/monthly-scope/read-monthly-activity.ts` to `activity_period_totals`
in `supabase/schemas/30-activity.sql`. The RPC takes an inclusive start and
exclusive end. A future reporting query could pass January to next January
and reuse validated groups and exact measures independently of Activity
pages. Give the year filter and presentation to the report route. Check the
Settings navigation touchpoints if it becomes a separate destination.

Extend `supabase/tests/30-activity.sql` for year boundaries, empty years
and owner isolation. Use `summary-view.test.ts` and `monthly-measures.test.ts`
as regression checks. Add report tests for inactive clinics, signed rows
and reconciliation with all twelve months.
