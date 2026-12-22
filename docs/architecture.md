# Architecture and shared components

MyClinics is a modular monolith. Follow a feature from its App Router entry
to the rule or data it needs. Keep those responsibilities distinct within
the same application. A simple read can go straight from a Server Component
to an authorized query.

Start with the [three change paths](#three-change-paths) for worked examples.
See [coding standards](coding-standards.md)
for implementation choices and [testing](testing.md) for verification.

## Organization

| What changes?                                                                              | Where does it belong?                                                                                                                                                |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL, layout, loading or error boundary, screen, action entry point, display transformation | Beside the route in `src/app`. Keep signed-in coordination shared by sibling screens in `src/app/(signed-in)`.                                                       |
| A business model, validation, calculation or policy                                        | In its feature under `src/lib`, even when only one screen uses it. Keep pure rules independent of React, Next.js, SDKs and UI.                                       |
| A use case such as saving a clinic                                                         | In the feature's application operation. Coordinate rules, authorized access and outcomes. Skip wrappers that only forward arguments.                                 |
| A database query, storage call or PDF engine                                               | In the owning feature's infrastructure. Isolate external formats and SDKs here. Share session and client setup through `src/lib/supabase`.                           |
| A concept with the same meaning across features                                            | A focused shared module under `src/lib` for money, calendar, monthly scope, navigation or auth. Leave screen labels and layout with their consumers.                 |
| A reusable control                                                                         | One folder per component in `src/lib/components` with colocated tests. Keep [live specimens](testing.md#shared-controls-and-screens) in `src/app/components/<slug>`. |

Start with files beside their owner. Group related route files in
`_components`, `_hooks`, `_actions`, `_providers` or `_lib` when that helps
someone find them. For instance, Activity has several result and form
components, while a single route action can stay beside its page. Organize
library code by feature first. Add `server` or `client` within a feature when
there are distinct runtime-specific modules to separate.

## Dependencies

- Routes consume explicit feature exports. Treat another route's files as
  private even without an underscore. Siblings may use their parent group's
  shared coordination. The shell must not reach down into a particular screen.
- Production `src/lib` must never import `src/app`. Keep dependencies acyclic,
  including type imports and re-exports. Move a shared contract to its owner
  when two consumers would otherwise import each other.
- Application operations can use pure rules and infrastructure. Give a real
  integration, such as private template storage, a small adapter when it
  isolates SDK calls or permits substitution. Avoid generic repository
  hierarchies or a mandatory interface per query.
- Keep browser and server imports separate along the entire import path.
  An interactive form may call an exported Server Action. It must not import
  the action's server implementation dependencies, even through a combined
  export file. Put browser-safe contracts where both sides can import them.

### Add a signed-in destination

Define the destination in [navigation](../src/lib/navigation.ts) in menu
order. Give it a path, Spanish label, availability and monthly scope policy.
The header and history guard recognize available paths. Only monthly links
carry the period and clinic. Activity owns its pagination.

For example, enabling Settings would require its authorized page under
`src/app/(signed-in)`, enabling its existing entry and adding the literal
path to [Proxy](../src/proxy.ts). Next.js reads the matcher at build time.
[The matcher test](../src/proxy.test.ts) checks every available destination.
Update the expected menu in [navigation tests](../src/lib/navigation.test.ts)
and verify keyboard order, active state and history in the running app.
Review which writes affect the new page before adding any invalidation.
Use [Summary](<../src/app/(signed-in)/summary/page.tsx>) as an example of
passing the verified owner, session context and render identity to `SignedInPage`.
This lets the history controller recognize a completed navigation.

### Automated dependency checks

`pnpm lint` runs ESLint and [the graph check](../scripts/check-architecture.mjs).
Run `node scripts/check-architecture.mjs` to isolate the graph or
`pnpm check:tooling` to exercise the negative cases. Diagnostics show paths
relative to `src`. Follow the arrows from importer to dependency.

- The [reader](../scripts/source-graph.mjs) uses the installed TypeScript
  compiler and project configuration for relative and `@/` imports, including
  directory indexes, re-exports, import types and literal `import()` and
  `require()` calls. Explicit type edges count for cycles and ownership.
  A mixed pair counts once as a value dependency.
- The graph includes JavaScript and TypeScript under `src`, including Proxy,
  catalogue examples and generated database types. Tests (`*.test.*`) and
  shared fixtures under `src/testing` are outside the graph. They can exercise
  multiple routes, but application imports of them fail. Keep test doubles
  aligned with the live path during review. Build output and CSS are outside
  the graph.
- Library code cannot import routes. Each route directory owns its files
  and private `_*` subtrees. Descendants can use shared modules at the app,
  route group and catalogue roots. Keep route entry points private. A shell
  reaching into a child or a sibling borrowing another screen's query must
  move that dependency to a shared owner.
- The check treats JSX files and modules in `lib/components` or
  `_components` as UI. Keep other modules independent of these files.
  Move reusable logic and contracts to a non-UI owner and import them from
  both consumers. Break cycles by separating the shared dependency.
- Runtime checks follow value paths from `"use client"` to `server-only`,
  `next/headers` or `node:` imports, stopping at file-level `"use server"`.
  The reverse check starts at server actions, `server-only` modules, Proxy
  and app pages, layouts and route handlers. It rejects `client-only` paths
  and stops at `"use client"`. Split mixed exports at the runtime boundary.

The [migration register](../scripts/architecture-exceptions.mjs) has no
active exceptions. Fix a violation at the importing module. The checker
matches exceptions by rule, importer, target and type-only status and
rejects stale entries. Never regenerate exceptions from a failing tree.
Keep retired paths in `retired` after removing their last callers. A missing
target fails resolution and restoring the file does not legalize its imports.

Review computed imports, worker code in strings, package internals, unmarked
browser or server APIs and authorization manually. Check that file placement
reflects real ownership and that pure rules stay independent of framework
and SDK calls. Review cohesion, component extraction, size and abstractions
in context.

## Supabase boundaries

Proxy refreshes cookies. Each protected page, query, action and handler must
verify access on the server. In `src/lib/supabase/session.ts`,
`requireSupabaseSession` shares verification within a render and
`requireSupabaseActionSession` verifies each call with writable cookies.
Use the verified identity for ownership. Browser markers, route visibility
and caller-supplied IDs cannot authorize access.

The SSR client uses the publishable key, request cookies and generated
`src/lib/supabase/database.types.ts`. Keep user-scoped reads and writes
subject to column grants and row-level security. Isolate privileged template
work behind the authorized server operation. Keep schema SQL, migrations,
seeds and database tests in [supabase/](../supabase/) under the
[database rules](../supabase/AGENTS.md) and [operating guide](supabase.md).

### Client choice

- `public-config.ts` in `src/lib/supabase` validates the HTTPS project origin
  and publishable key. These two values are visible in browser builds.
  The signed upload in `clinics/template-save.ts` uses them with a file-specific
  grant and no persistent session. Never add a secret to this module.
- Use `requireSupabaseSession` for render reads and
  `requireSupabaseActionSession` for actions that redirect to sign-in. Call
  them before catching SDK exceptions. Keep redirects and invalidation
  outside those catches so framework control flow propagates.
- For a protected Route Handler returning an HTTP status, use
  `readWritableSupabaseSession`. An absent session returns 401 on the private
  template route. Actions and handlers use a new writable client per request
  so a token refresh can update cookies. Auth protocol endpoints such as the
  callback use `createWritableSupabaseAuthClient` directly.
- Only [the template server](../src/lib/templates/server.ts) reads the
  [server secret](supabase.md#application-configuration)
  and constructs the non-persistent privileged client. Pass the verified
  user's client into it for ownership checks. Missing configuration must stop
  the operation without trying a more privileged key or exposing settings.

### Data results and examples

Use [DataResult](../src/lib/supabase/data-result.ts) at the server boundary.
An empty collection is a successful `data: []`. Return `malformed` for an
invalid response, `denied` for permission loss, `conflict` for an incompatible
write and `unavailable` for an outage. Add a feature-specific detail only
when the operation identifies it reliably. Presentation maps safe outcomes to
Spanish feedback and can offer the same retry for several causes. Log only
fixed operation labels for unexpected exceptions. Never log response bodies,
exception messages, credentials, PDF data or private records.

1. [Clinic reads](../src/lib/clinics/list-clinics.ts) share a cursor and
   row validation. `SavedClinics` uses `listClinics` for editing, and
   `InvoicesPage` uses `listInvoiceClinics` for selection and template identity.
   Activity and Summary pass their verified client to `readMonthlyClinics`
   to skip template queries and apply monthly eligibility separately.
   Use the same session for all pages. Order by a
   unique key, advance the cursor using the exact last ID and continue until
   an empty page, even after a short one. For bounded metadata filters, remove
   each returned key from the requested set until exhausted or an empty page.
   Reject repeated or unexpected keys and incomplete linked metadata.
   Never display a partial list. Return mapped clinics to the two screens.
2. The `deleteClinic` action calls [deleteOwnedClinic](../src/lib/clinics/delete-clinic.ts).
   It checks the current user against the draft owner before sending the
   exact ID to the owner-scoped `delete_clinic` RPC. Only a matching reply
   confirms deletion. Guarded file cleanup cannot undo that result.
   The route then revalidates Clinics, Activity, Summary and Invoices.
   Failed writes leave the draft available for recovery within its session.

Select bigint IDs and decimals as text and validate external values from
`unknown` before mapping. The examples need no SDK overrides. Where generated
types cannot express a cast projection or nullable RPC argument, keep the
override on the individual SDK call and explain the SQL guarantee there.
For example, Activity accepts a null description despite the generated RPC
argument type. An override cannot validate returned data or recover precision
already lost in a JSON number.

## Three change paths

Paths below start in `src/app/(signed-in)` unless otherwise indicated.
The named files are present today.

### Change an Activity earnings rule

Start with [rounding](requirements.md#currency-and-rounding). The Activity
feature owns the pure preview, currently `activityEarnings` in
`src/lib/activity/activity-entry.ts`, called by `evaluateActivity` in the same file.
The `activity/_components/use-activity-form.ts` hook connects the result to the form.
The preview uses exact arithmetic from `src/lib/money.ts`. For a persisted rule,
trace `src/lib/activity/write-activity.ts` to the RPCs and generated gross and
net columns in [30-activity.sql](../supabase/schemas/30-activity.sql).
PostgreSQL computes saved figures. Summary consumes rounded rows, and
invoices have an independent withholding policy.

Compare the same signed half-cent and direct-entry examples in
`src/lib/activity/activity-entry.test.ts` and
[SQL tests](../supabase/tests/30-activity.sql). Check the roll-up in
`src/lib/monthly-scope/read-monthly-activity.test.ts`. A preview-only change cannot change saved totals.

### Adjust a table's presentation

For column alignment in Summary, edit `summary/_components/summary-breakdown.tsx`.
It uses the same entries for table rows and mobile cards. Both Activity and
Summary read validated groups from `src/lib/monthly-scope/read-monthly-activity.ts`.
Only Activity pages the individual rows. The breakdown uses
`src/lib/monthly-measures/monthly-measures.ts` for values and labels.
Leave aggregation and the authorized query untouched. Check header and cell
alignment, long clinic names and the transition to mobile cards live.
`monthly-measures.test.ts` beside the formatter checks adjustment values
and signs. It cannot verify layout.

### Change an authenticated clinic save

Start at `clinics/clinic-form.tsx`. The form shares one create/edit flow.
`_components/use-clinic-save.ts` retains drafts and coordinates feedback.
`clinic-save-state.ts` decides whether a committed operation closes the form,
needs cleanup or leaves newer edits for explicit submission. Follow
`template-save.ts` to the begin,
finish and cancel actions in `template-actions.ts`, even for a save without
a PDF. The route adapts form fields and Spanish validation feedback
in `clinic-write.ts`. The [pure clinic rules](../src/lib/clinics/clinic.ts)
check the submitted length before trimming and parse percentages in basis
points. The [save operation](../src/lib/clinics/save-clinic.ts) checks the
current session against the draft owner at every step. It delegates to
`src/lib/templates/server.ts` and `infrastructure.ts`, checking for a recorded
outcome before committing. After a confirmed write the route invalidates
Clinics, Activity, Summary and Invoices.

Within `src/lib/templates`, `infrastructure.ts` verifies the session for
each operation. `template-database.ts` calls the owner-scoped RPCs and
`template-request.ts` checks request states, byte identities and receipts.
`template-storage.ts` limits the signed upload to one path and handles
private reads and deletion. `template-recovery.ts` retries only the affected
object after a fresh database guard. Keep runtime imports relative with
explicit `.ts` extensions for the Node validation tools.

Exercise `clinics/template-actions.test.ts` for redirects, conflicts and
lost responses, `clinics/template-save.test.ts` for retries and
[private template SQL tests](../supabase/tests/50-private-templates.sql)
for persistence. Verify a plain edit and a replacement through the form
with a synthetic owner.

## Template PDFs

Start in `src/lib/templates`. [The contract](../src/lib/templates/pdf-contract.ts)
owns the byte limit and the five field names. The clinic picker and the
[Node worker](../src/lib/templates/pdf-worker.ts) run the same
[inspection](../src/lib/templates/pdf-inspection.ts). The picker gives
advisory feedback. Only the server validates the private upload against
the authorized claim. It checks size again before allocating a worker,
hashes the exact slice it transfers and enforces a five-second deadline
and heap and stack limits. No parser rules are duplicated in a worker string.

Keep the worker URL relative to `import.meta.url` and runtime imports explicit
with `.ts`. Node 24 runs the source directly and Turbopack emits a worker
chunk. Pass `{ bytes }` because Turbopack adds runtime properties to the
outer object. [Parity tests](../src/lib/templates/pdf-inspection.test.ts)
send identical fixtures through both paths and check the server receipt.
After a build, check the Clinics trace for the worker and external `pdf-lib`
and exercise the emitted worker as well as the
[Node import check](regression-baseline.md).

For invoices, [`invoiceFields`](../src/lib/invoices/invoice.ts) validates
each input independently and formats the result of `invoiceAmounts`. Round
withholding before subtraction. [The invoice adapter](../src/lib/invoices/fill-invoice-pdf.ts)
maps these values to the five template fields. The
[renderer](../src/lib/templates/pdf-rendering.ts) fills the inspected
document once and removes the form and its widget annotations. Keep
inherited styles, font selection and per-widget resource registration in
[PDF appearances](../src/lib/templates/pdf-appearance.ts). Exercise both
pages with `pnpm test fill-invoice-pdf.test.ts`. PDF.js has a separate
browser worker. [The asset script](../scripts/pdf-assets.mjs) copies it,
the fonts, character maps and WebAssembly from the installed package before
development and production builds.

On the Invoices route, `useInvoicePdf` reads one private template per
selection, revision, server render and retry. Each edit starts a distinct
generation, even when it restores earlier values. Only the current result
can supply the preview bytes and the download shared by both buttons.
A rendering failure invalidates that result. Test late completions and
raw draft restoration with `pnpm test invoice-form.test.tsx`.

## Session continuity

The [session transitions](<../src/app/(signed-in)/_components/session-lifecycle.ts>)
decide when a server-verified generation can remain visible during a check.
Expiration and document suspension require verification before revealing it.
The [browser monitor](<../src/app/(signed-in)/_components/session-monitor.ts>)
checks the generation fence, owns requests, subscriptions and expiry timers,
and discards stale responses. The history guard presents recovery, retains
drafts across retryable failures and retires them on sign-out, session
replacement or loss of the fence. Authorization stays on the server.

[History navigation](<../src/app/(signed-in)/_components/history-navigation.ts>)
tracks up to 32 visited URLs and render identities. It coordinates local
recovery and [scroll and focus](<../src/app/(signed-in)/_components/history-scroll.ts>)
for same-document traversal. The shell enables native link prefetch for
alternate destinations when the session is visible. Next owns the payloads.
[Data invalidation](<../src/app/(signed-in)/_components/data-invalidation.ts>)
leaves local writes to Server Action revalidation and schedules one follow-up
for changes observed during refresh. Invoice changes revoke the selection
and generated PDF synchronously before that shared refresh.

## Signed-in form drafts

The history guard owns one [draft store](<../src/app/(signed-in)/_components/continuity-drafts.tsx>)
per sign-in. It keeps up to 32 URL scopes in memory, including the monthly
filters and page. Define a typed draft beside the editor. Pass an exact target
ID for independent edits and a form input ref to remember focus. Clear the
draft on success or explicit discard. Failed writes leave the input in place.
Updates from a closed editor or retired session cannot restore it.

Activity keeps the open operation and its fields together. Clinics keeps
the original revision, intended template change, local File and recovery
checkpoint with the fields. An interrupted file check requires reselection.
Validation messages, upload grants and pending indicators stay local to the
current interaction. Invoices restores raw inputs and reads the template again.

## Component reuse

Consult the [visual references](screens.md#visual-design-references),
including Alexandria and the relevant Stitch HTML and screenshot. Look for an
existing component first. Prefer composition or a focused prop over unrelated
mode flags. Keep generic controls independent of business rules. Preserve
labels, focus, keyboard interaction and pending, empty and error states.
See [component examples](coding-standards.md#components-and-cohesion).

## Component documentation

Keep demonstrations in the development-only `/components` catalogue.
Proxy returns 404 for the catalogue in production. Reusable components
must not reference catalogue routes, specimens or tests, even in comments.
Use names and types to describe the API. Avoid prop inventories and separate
manuals per component.

## Next.js and styling

Use Next.js App Router, React, TypeScript, pnpm and Tailwind CSS v4 through
`@tailwindcss/postcss`. Use utilities and shared theme tokens for new UI.
Keep theme and application-wide base styles in `src/app/globals.css`.
Existing CSS Modules can remain. Follow the
[rendering and state conventions](coding-standards.md#rendering-and-state).
