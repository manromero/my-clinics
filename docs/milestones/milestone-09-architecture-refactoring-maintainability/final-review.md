# Milestone 09 final architecture review

Clinics has one save operation. Activity and Summary read the same monthly
totals. All four screens share one destination list. A contributor can change a calculation
without opening a React component or change a Summary layout without
decoding database rows. The main cost that remains is tracing a save
across a browser, a server operation and private storage. Start with the
[current change paths](../../architecture.md#three-change-paths).

## Comparable inventory

| Tracked source                        | Task 01 start `d86f682` | After Task 02 `7e47289` | Task 21 base `b86cf52` |
| ------------------------------------- | ----------------------: | ----------------------: | ---------------------: |
| Application files                     |                     110 |                     110 |                    139 |
| Application newlines                  |                   9,948 |                   9,948 |                 11,277 |
| Test files                            |                      55 |                      57 |                     76 |
| Internal directed pairs               |                     320 |                     320 |                    430 |
| Pairs with a value import             |                     291 |                     291 |                    362 |
| Type-only pairs                       |                      29 |                      29 |                     68 |
| Import cycles                         |                       0 |                       0 |                      0 |
| Direct runtime / development packages |                  8 / 20 |                  8 / 20 |                 8 / 20 |

Task 21 changes guidance and the blank environment example. Its source
tree matches Task 20. To reproduce, take each revision's tracked `src` and
`tsconfig.json` and use the same [graph reader](../../../scripts/source-graph.mjs)
on each root. Follow the [starting scope](starting-inventory.md#comparable-scope).
Count `*.test.ts(x)` separately. Omit the catalogue, generated database
types and test support, including the original PDF fixture and all five
helpers now in `src/testing`. Count newlines in the remaining TS and TSX
files, keeping only graph pairs with both endpoints in that set. A value
import wins over a type import for the same pair. The full lint graph also
checks catalogue and generated code. Package declarations and the lockfile
are unchanged.

The four signed-in feature directories together shrank from 44 files and
4,729 lines to 40 and 3,707. `src/lib` grew from 49 files to 75, including
seven additional template modules for separate database, storage, recovery
and PDF responsibilities. Shared signed-in coordination grew from seven
files to thirteen as session decisions, subscriptions, navigation and page
restoration acquired separate owners. More imports now connect these parts.
For a session timing issue, start at `session-monitor.ts`. For a history
timeout, start at `history-navigation.ts`. A change to both still needs
the guard integration tests.

## Dependency audit

The [initial inventory](starting-inventory.md#import-inventory-for-task-05)
listed nine edges. [Task 05](<task 05 - architecture checks.md>) also
tracked the two obsolete save callbacks at `b521ab8`. All eleven
exceptions are gone.

| Removed by | Former dependencies                                                   | Current owner                                                                                                   |
| ---------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| 07         | Clinics, Activity and Invoices → decimal input parser (3)             | `lib/decimal.ts` owns syntax and `lib/money.ts` owns monetary parsing and rates. The input consumes the parser. |
| 10         | Login and OAuth callback → Activity (2), shell → Clinics sign-out (1) | `lib/navigation.ts` supplies the initial URL. The signed-in group owns `sign-out.ts`.                           |
| 11         | Invoices → Clinics query (1)                                          | `lib/clinics/list-clinics.ts` projects owned clinics and template identities.                                   |
| 11         | Clinic write and upload modules → React field types (2)               | `clinics/clinic-write.ts` owns `TemplateIntent`.                                                                |
| 11         | Creation and list → legacy create and update actions (2)              | Both use `ClinicForm` and `lib/clinics/save-clinic.ts`, including plain saves.                                  |

The [register](../../../scripts/architecture-exceptions.mjs) protects 16
retired paths. None is present. The graph found no unresolved cycle,
route-private import, library-to-route dependency, logic-to-UI dependency
or marked runtime violation. Restoring even the old type-only import from
`template-save.ts` to `clinic-template-field.tsx` triggers `logic-to-ui`.
The only files without incoming application pairs beyond page, layout,
loading, error and handler entries were Proxy and the PDF worker. Next.js
loads Proxy and `pdf-validation.ts` starts the worker by URL.

Tests follow the rule or interaction. The Clinics `list-clinics.test.ts`
journey deliberately exercises both Clinics and Invoices with capped HTTP
responses. `authorized-access.test.ts` covers multiple authenticated
entries. The shared test helpers stay outside production imports. See
[regression cases](../../regression-baseline.md#regression-cases-added-after-task-02)
for the stale invoice, rejected replacement and capped read fixes.

### Remaining review responsibilities

- **Feature owners** check intent and precision. The graph recognizes UI by
  location and syntax. It cannot infer whether a plain TypeScript file is a
  pure rule. Clinic, Activity and invoice rules use shared parsing without
  React or SDK calls. The clinic browser converts basis points for transport,
  then the server validates the untrusted percentage and converts it for
  the RPC. Removing this second check would trust caller input. Persisted
  Activity and preview rounding still need paired SQL and TypeScript examples.
- **Template and session owners** check authorization, late responses and
  cleanup. Runtime markers cannot prove ownership or follow worker URLs.
  The privileged client stays behind `server-only`. Keep the Node import,
  worker and browser recovery checks. A successful UI deletion alone cannot
  prove physical object removal.
- **Tooling owners** should keep the existing graph and strict compiler
  settings. A second dependency scanner would still need project-specific
  route and action rules. No missed import in this review justified that
  duplication. Separate compiler probes produced 66 diagnostics with
  `noUncheckedIndexedAccess` and 68 with `exactOptionalPropertyTypes`.
  For example, the date regex already ensures three parts before splitting,
  and focus snapshots explicitly store undefined optional fields. These
  counts include tests and are not defect counts. Revisit a flag with a
  concrete missed case and focused tests before changing contracts throughout
  the application.

## Design exercises only

Compare the [starting paths](starting-inventory.md#design-exercises-for-task-21).
Route paths below are relative to `src/app/(signed-in)`. Library paths
start at `src/lib`. These scenarios add no product behavior.

### Settings

Add `settings/page.tsx` using `supabase/session.ts` and `SignedInPage`,
enable the non-monthly entry in `navigation.ts` and extend `src/proxy.ts`.
The static matcher remains a separate edit because Next.js analyzes literals.
The shell, menu and history controller now derive their lists from navigation.
Previously the shell and guard each needed edits. Review invalidation when
introducing a write. Extend `navigation.test.ts` and `proxy.test.ts` and
check `main-navigation.test.tsx`, `signed-in-shell.test.tsx` and
`signed-in-history-guard.test.tsx` for direct signed-out access, active
links, keyboard order, Back and return to monthly filters.

### Configurable Activity IRPF

A future settings operation would own the authenticated default. Supply it
to `activity/activity-entry.ts` via the Activity page and
`activity/_components/use-activity-form.ts`. Update creation in
`supabase/schemas/30-activity.sql` and its migration together. PostgreSQL
must select the owner's rate. Preserve `applied_irpf` on edits and verify
`activity/read-activity.ts` and `activity/write-activity.ts`. The old
route-local preview is gone. The fixed adjustment label now lives in
`monthly-measures/monthly-measures.ts` and serves Activity and Summary.
Mixed rates need a neutral label. Keep the adjustment as saved net minus
gross. Invoices independently round withholding at a fixed 15% in
`invoices/invoice.ts`.

Extend `activity-entry.test.ts`, `saved-activity-results.test.tsx`,
`supabase/tests/30-activity.sql` and `monthly-measures.test.ts` for changed
defaults, old rows, owner isolation, signed ties and mixed totals. Keep
`invoice.test.ts` and `fill-invoice-pdf.test.ts` fixed, including 0.10
gross yielding 0.02 withheld and 0.08 net.

### Annual reporting

Give the report route its own year filter, authorization and presentation.
Follow the Settings steps for a new destination. The existing
`activity_period_totals` RPC in `supabase/schemas/30-activity.sql` accepts
January 1 through the next January 1 exclusive. There is no need to page
through Activity or import Summary. The old Summary decoder is gone, but
`parseGroups` is private in `monthly-scope/read-monthly-activity.ts` and
`scopedActivity` in `monthly-scope/monthly-activity.ts` also applies month
selection. Extract the common decoding and group reconciliation when the
second period exists. Keep month-specific scope separate. Review
`activity/_lib/finish-activity-write.ts` and clinic invalidation for stale
reports after edits.

Add annual query and route tests. Extend `supabase/tests/30-activity.sql`
for boundaries, empty years and owner isolation. Reconcile signed rows
and inactive clinic history with twelve months and protect existing
`read-monthly-activity.test.ts` and `monthly-measures.test.ts` behavior.
