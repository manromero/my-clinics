# Milestone 09 — Architecture, refactoring and maintainability

## Objective

Make a change to a MyClinics feature easy to locate, understand and verify.
Keep the existing Next.js application and Supabase project model. Give business
rules clear owners and keep related code close together.

The user approved the architecture and simplicity guidelines recorded in
[Task 01](<task 01 - architecture and coding standards.md>). Each task starts
only when assigned. This plan grants no access to hosted targets.

## Scope and boundaries

- Preserve the [business rules](../../requirements.md#confirmed-business-rules),
  [screens](../../screens.md#screen-map), Spanish interface, responsive layouts,
  accessibility, account isolation and saved data throughout the migration.
- Keep the current stack, schema, calculation policies and storage lifecycle.
  Settings, configurable IRPF, annual reporting, redesign, deployment and
  changes to the development workflow are outside this milestone.
- **One React component per file by default.** Keep trivial one-use markup
  inline. Allow small, tightly coupled private components to share a file in
  exceptional cases. Keep local helpers, constants and types with their owner.
  Introduce a directory or layer only when its responsibility warrants it.
- Keep each change independently reviewable and the application working after
  each task. Separate file moves from logic changes where practical. Correct
  regressions introduced by a task in that task.
- Resolve the known invoice and template defects in Task 03 and incomplete
  clinic and template reads in Task 04. Preserve these fixes through later
  refactors. Record other pre-existing defects separately for a scope decision.

## Submilestones and task index

Follow the numeric order as the default. The last column lists direct
prerequisites. A task may proceed once its prerequisites are available on the
assignment base. Read the linked specification for the authoritative status.

### A. Architecture, early fixes and regression protection

Define the architecture, reproduce and fix the known defects, and enforce
dependency rules before reorganizing the application. Tasks 01–06 run in
order. Keep the fixes separate from the structural refactors.

| Task                                                                                                         | Direct dependencies |
| ------------------------------------------------------------------------------------------------------------ | ------------------- |
| [01 — Define architecture and coding standards](<task 01 - architecture and coding standards.md>)            | None                |
| [02 — Reinforce regression testing and validation](<task 02 - regression testing and validation.md>)         | 01                  |
| [03 — Fix stale invoice downloads and rejected template recovery](<task 03 - invoice and template fixes.md>) | 02                  |
| [04 — Read all clinics and template metadata](<task 04 - clinic and template pagination.md>)                 | 03                  |
| [05 — Enforce architecture boundaries during migration](<task 05 - architecture checks.md>)                  | 04                  |
| [06 — Organize tests and shared testing utilities](<task 06 - test organization.md>)                         | 05                  |

### B. Shared foundations

Establish domain, data, UI and navigation conventions with real consumers.

| Task                                                                                     | Direct dependencies |
| ---------------------------------------------------------------------------------------- | ------------------- |
| [07 — Centralize shared domain primitives](<task 07 - shared domain primitives.md>)      | 06                  |
| [08 — Standardize data access and error handling](<task 08 - data access and errors.md>) | 07                  |
| [09 — Refactor shared UI components](<task 09 - shared ui components.md>)                | 07                  |
| [10 — Centralize routing and navigation](<task 10 - routing and navigation.md>)          | 07                  |

### C. Business features

Apply those conventions to Clinics, Activity and Summary.

| Task                                                                                | Direct dependencies |
| ----------------------------------------------------------------------------------- | ------------------- |
| [11 — Consolidate clinic persistence](<task 11 - clinic persistence.md>)            | 04, 06, 07, 08      |
| [12 — Refactor clinic forms and state management](<task 12 - clinic form state.md>) | 09, 11              |
| [13 — Refactor monthly activity](<task 13 - monthly activity.md>)                   | 07, 08, 09, 10, 11  |
| [14 — Refactor monthly summary](<task 14 - monthly summary.md>)                     | 13                  |

### D. Templates and invoices

Separate private storage, document processing and interactive generation.

| Task                                                                                            | Direct dependencies |
| ----------------------------------------------------------------------------------------------- | ------------------- |
| [15 — Refactor private template infrastructure](<task 15 - private template infrastructure.md>) | 08, 11              |
| [16 — Refactor PDF processing and validation](<task 16 - pdf processing and validation.md>)     | 15                  |
| [17 — Refactor invoice generation and preview](<task 17 - invoice generation and preview.md>)   | 07, 09, 10, 11, 16  |

### E. Application state and sessions

Isolate drafts, session transitions and navigation after migrating their consumers.

| Task                                                                                                                | Direct dependencies |
| ------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [18 — Refactor draft management](<task 18 - draft management.md>)                                                   | 12, 13, 17          |
| [19 — Refactor session lifecycle management](<task 19 - session lifecycle.md>)                                      | 10, 18              |
| [20 — Refactor navigation continuity and synchronization](<task 20 - navigation continuity and synchronization.md>) | 19                  |

### F. Consolidation

Audit the existing checks and assess the cost of future changes.

| Task                                                                                                                  | Direct dependencies |
| --------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [21 — Consolidate the architecture and perform the final review](<task 21 - architecture checks and final review.md>) | 01–20               |

## Maintainability baseline

The initial review of `7f8a0b0` counted 110 application TypeScript files
(9,948 lines) and 55 application test files. The application count includes
shared UI and excludes tests, catalogue specimens, generated database types
and PDF fixtures. The review found no cycles in application imports. It found
business code importing the decimal input helper, routes importing other
routes' internals and multiple save implementations for Clinics.

At assignment time, compare the actual starting revision using the same scope.
For each design exercise in Task 21, identify which files a contributor must
read or edit and which tests protect that change. Use these paths alongside
the counts to judge whether a split helps maintenance.

The [final comparison](final-review.md) reconciles the starting inventory
with the delivered modules, dependency checks and three design exercises.

## Review points

- **After 01** check the written standards against the approved design, using
  the clinic save and Activity calculation examples to catch unnecessary layers.
- **After 10** check that the shared contracts work for real consumers and that
  adding a destination has a predictable scope.
- **After 17** trace a clinic save through invoice generation and compare
  Activity with Summary before reorganizing session-wide state.
- **After 21** review the resulting architecture, outstanding trade-offs and
  evidence of behavior preservation.

## Validation

Use the [project checks](../../../AGENTS.md#validation) and the existing
[development workflow](../../development-workflow.md#validation-and-revision-changes).
Choose the execution level at assignment time. Task criteria describe the
additional evidence for the affected behavior. Reuse verified results where
applicable and keep execution details in the delivery record.

From Task 05 onward, run the dependency checks with the normal project
validation. Each migration removes its resolved exceptions and keeps the
regression tests from Tasks 03–04 passing. Verify the fixes and demonstrate
a rejected dependency before starting the structural work in Task 07.

For affected UI, follow the [visual checks](../../development-workflow.md#visual-pr-evidence)
and exercise shared components in the live development catalogue and their
consumers. Use [synthetic signed-in sessions](../../supabase.md#local-signed-in-validation)
for private flows. Follow the [database rules](../../../supabase/AGENTS.md)
for integration work. Separate local checks from hosted checks and report any
coverage gaps explicitly.

## Completion criteria

- The 21 task specifications are satisfied under the applicable workflow.
  Existing user journeys remain usable, with no known unresolved regressions
  introduced by this milestone.
- Returning to the same invoice inputs cannot restore a stale download.
  A rejected template can be discarded without losing other edits. Clinics
  and Invoices show complete results under a response cap.
- The Task 05 checks reject new dependency violations. Every remaining
  exception is specific, justified and reviewed in Task 21.
- Domain rules can be tested independently of React. Routes use supported
  module contracts. Clinic saves follow one production path. Session, draft
  and navigation responsibilities are separately testable.
- The final review compares the starting and ending dependency graphs,
  organization and change paths. It explains any remaining exceptions and
  material file growth without imposing file-count or line-count quotas.
- Current guidance and automated checks make these decisions discoverable
  without consulting delivery histories.
