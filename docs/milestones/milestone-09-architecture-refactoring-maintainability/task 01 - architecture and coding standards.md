# Task 01 — Define architecture and coding standards

Status: `done` — [PR #90](https://github.com/manromero/my-clinics/pull/90)

## Objective

Make the approved architecture usable by a contributor deciding where to put
a change, what it may depend on and how to verify it.

## Scope

This task has no prerequisites. See the [milestone validation plan](readme.md#validation).

Translate the decisions below into the [architecture guide](../../architecture.md),
concise coding and testing guidance and links from the [agent instructions](../../../AGENTS.md).
Use `docs/coding-standards.md` and `docs/testing.md` for their respective
conventions. Keep the architecture guide focused on ownership and boundaries.
Use English for code, comments, tests, commits and project documentation and
Spanish for user-facing text. Keep one authoritative home per decision. Reserve
decision records for durable trade-offs that need context. This task covers
guidance and an inventory of deviations. Later tasks change code and tooling.

### Approved module boundaries

- Keep a modular monolith with the existing App Router, React, TypeScript,
  Tailwind, pnpm and Supabase. Separate presentation, application operations,
  domain and infrastructure by responsibility. Simple reads may go directly
  from a Server Component to an authorized query. Skip pass-through layers.
- Keep pages, layouts, loading and error boundaries, route UI and screen-specific
  behavior in `src/app`. Put signed-in coordination at the shared route group.
  Introduce `_components`, `_hooks`, `_actions`, `_providers` or `_lib` only
  where they help organize related files.
- Keep business models, validation, calculations and operations in cohesive
  feature modules under `src/lib`, even when a rule serves one screen today.
  Keep screen-specific display transformations local. Use shared modules for
  money, calendar, monthly scope, navigation, auth and Supabase clients.
- Routes consume explicit module exports. Production library code must never
  import route implementations. Routes must not import another route's private
  files. Keep pure rules independent of React, Next.js, SDKs and UI components.
  Keep browser and server imports distinct, including through re-exports.
- Prefer named exports, direct imports and `import type`. Follow framework
  export conventions. Organize by feature before adding optional `server` or
  `client` directories. Add an adapter or interface when it isolates a real
  integration or substitution. Avoid generic repository hierarchies.

### Simplicity and component guidelines

- Default to one React component per file, including route components.
  Inline trivial markup used once. Extract a meaningful visual unit for
  reuse, independent behavior, readability, testing or separate evolution.
  A complex one-use template field qualifies. A one-use heading normally
  stays inline. Exceptionally, a tiny private component inseparable from
  its parent may stay in the same file.
- Keep related functions, local types, constants and transformations together.
  A money module can own parsing, formatting and rounding. Avoid a file per
  helper, empty directories, speculative abstractions and arbitrary size limits.
  Review how many files a developer needs to open and change together.
- Retain one folder per shared component with colocated tests, a live catalogue
  for specimens and shared theme tokens. Prefer composition to unrelated mode
  flags. Retire temporary code and replaced implementations with their migration.

### Programming conventions

- Use kebab-case paths, PascalCase components and types, camelCase functions,
  descriptive boolean names, `use…` hooks, `on…` callbacks, `handle…` event
  handlers and `…Action` server entry points. Prefer focused functions, early
  returns and named options for ambiguous arguments. Explain non-obvious
  constraints in comments. Remove commented-out code.
- Keep TypeScript strict. Validate external values from `unknown`, narrow
  before use and justify unavoidable assertions at the boundary. Prefer
  `type` for ordinary contracts, readonly inputs where appropriate and
  discriminated unions for mutually exclusive states. Distinguish domain,
  draft, transport and display shapes only when their semantics differ.
- Use exact bigint cents, integer basis points, validated identifiers and
  calendar dates. Preserve precision through explicit transport conversions.
  PostgreSQL owns persisted Activity calculations, TypeScript owns previews
  and independent invoice rules. See [rounding](../../requirements.md#currency-and-rounding).
- Default to Server Components. Keep browser boundaries close to interactions.
  Derive values during rendering, keep filters in the URL and scope local
  state, reducers, hooks and contexts to their consumers. Use effects for
  external synchronization with cleanup and stale-response handling.
- Verify authorization at every protected entry point. Keep credentials
  server-only, map database rows at the boundary, distinguish expected errors
  from unexpected failures and preserve redacted diagnostics. Keep UI text
  separate from error codes. Preserve account isolation across session changes.
- Colocate focused tests, organize integration and browser checks by journey,
  and share synthetic helpers only when needed. Use existing tools first.
  Evaluate dependencies and stricter compiler options against concrete risks.

## Acceptance criteria

- A contributor can locate a new earnings rule, a presentation-only table
  change and an authenticated clinic write using the guides alone. Trace each
  example through its dependencies and tests.
- Show a justified extraction, an inline one-use element and a valid private
  exception. Explain why a new folder, component or abstraction earns its place.
- Map observed deviations to Tasks 02–21 and identify which rules are
  mechanically checkable and which require review. Record the source, target
  and owner of each existing import violation for Task 05. Distinguish the
  existing layout from the target while migration is underway.
- Confirm the [starting inventory](readme.md#maintainability-baseline) and
  trace Settings, configurable Activity IRPF and annual reporting as design
  exercises for Task 21. Do not implement those features.
- Check document links and examples against the checkout. The guidance
  introduces no application changes, new packages or additional approval gates.
