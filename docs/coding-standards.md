# Coding standards

Use English for code, comments, tests, commits and project documentation.
Write user-facing text in Spanish. Follow [architecture](architecture.md)
for ownership and [testing](testing.md) for coverage. Keep each decision in
one place and link to it. Reserve decision records for durable trade-offs
whose rationale would otherwise be lost.

## Names and functions

- Use kebab-case paths, PascalCase components and types, and camelCase
  functions. Follow framework file and export conventions such as `page.tsx`
  with a default export. Otherwise prefer named exports, direct imports
  and `import type`.
- Choose booleans that read as conditions (`isSaving`, `canRetry`). Use
  `use…` for hooks, `on…` for callback props, `handle…` for event handlers
  and `…Action` for server entry points.
- Give functions one purpose. Return early for invalid inputs. Use named
  options when positional values could be confused, such as a clinic ID and
  a revision. Comment on non-obvious constraints. Remove commented-out code.

## Components and cohesion

Default to one React component per file, including route components.
Extract a meaningful unit when it improves reuse, readability, testing or
independent behavior and evolution. In `src/app/(signed-in)`:

- `clinics/clinic-template-field.tsx` deserves its own file even with one
  form consumer. It handles file selection, validation feedback and recovery
  and can be tested independently.
- Keep the one-use section heading inline in
  `summary/_components/summary-breakdown.tsx`. A wrapper would only rename
  the markup.
- The tiny private `ClinicActivityLink` in that same file can stay there.
  It keeps the accessible clinic name identical in both layouts and has no
  independent behavior. Revisit the exception if other screens need it.

Keep related helpers, constants, local types and transformations together.
A money module can own parsing, formatting and rounding. Count how many files
someone must open and change together before splitting one. Avoid arbitrary
size limits, one file per helper, empty directories and speculative abstractions.
Retire temporary paths, replaced implementations and obsolete mocks with
their migration.

## Types and values

Keep TypeScript strict. Prefer `type` for ordinary contracts and readonly
inputs where mutation is unnecessary. Use discriminated unions to associate
data with valid states, such as a ready preview with bytes or a failure
with an error code. Separate draft, domain, transport and display shapes only
where meaning changes. An incomplete decimal is valid while typing and
cannot be saved as money.

Validate external data from `unknown` and narrow before use. Isolate any
unavoidable assertion or SDK type override at the boundary and explain
what guarantees it. Validate database bigint IDs as exact positive decimal
strings and distinguish them from revisions and template UUIDs. Check real
calendar dates, including leap days. Preserve date-only values without a
time-zone conversion and use Madrid time for local defaults.

Use `bigint` cents and integer basis points internally. Convert decimal text
and serialized cents explicitly at the boundary, without a floating-point
round trip. Follow [Activity rounding](requirements.md#currency-and-rounding)
and [invoice withholding](requirements.md#invoice-templates-and-generation)
separately. TypeScript owns previews and invoice arithmetic. See the
[Activity change path](architecture.md#change-an-activity-earnings-rule)
for persisted calculations.

Use [decimal](../src/lib/decimal.ts) for decimal syntax and hundredths,
[money](../src/lib/money.ts) for cents, rates and rounding,
[identifiers](../src/lib/identifiers.ts) for IDs and
[calendar](../src/lib/calendar.ts) for dates. Keep localized input and
display strings at the edges. Recheck submitted fields on the server even
when the form used the same parser.

## Rendering and state

Default to Server Components. Place `"use client"` close to state, browser
APIs and event handlers. Derive values during rendering. Keep shareable
filters in the URL and local edits near their consumer. Use a reducer for
related transitions, a hook for coherent behavior and context only across
the consumers that need it.

Reserve effects for external synchronization. Dispose of subscriptions,
timers and object URLs. Cancel obsolete work or ignore late completions by
request identity, even when inputs repeat. Scope private drafts and responses
to the current account and session generation. On sign-out or session change,
prevent stale work from restoring private content.

## External operations and failures

Apply the [authorization rules](architecture.md#supabase-boundaries).
Keep credentials and privileged configuration server-only. Validate and
map database rows before returning data to presentation. For capped reads,
use stable unique ordering, check cursor progress and continue to exhaustion.
A short page alone does not establish completeness.

Distinguish empty success, malformed data, denied access, conflict and
unavailability. Return typed outcomes for expected failures. Map codes
to Spanish messages at the UI boundary. Preserve framework redirects and
redacted diagnostics for unexpected failures. Exclude credentials, private
records and PDF contents from logs.
