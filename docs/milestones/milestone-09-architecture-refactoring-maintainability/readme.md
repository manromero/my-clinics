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
  regressions introduced by a task in that task. Record pre-existing product
  defects separately for a scope decision.

## Submilestones and task index

Follow the numeric order as the default. The last column lists direct
prerequisites. A task may proceed once its prerequisites are available on the
assignment base. Read the linked specification for the authoritative status.

### A. Architecture and regression protection

Document the approved boundaries and make changes verifiable.

| Task                                                                                                 | Direct dependencies |
| ---------------------------------------------------------------------------------------------------- | ------------------- |
| [01 — Define architecture and coding standards](<task 01 - architecture and coding standards.md>)    | None                |
| [02 — Reinforce regression testing and validation](<task 02 - regression testing and validation.md>) | 01                  |
| [03 — Organize tests and shared testing utilities](<task 03 - test organization.md>)                 | 02                  |

### B. Shared foundations

Establish domain, data, UI and navigation conventions with real consumers.

| Task                                                                                     | Direct dependencies |
| ---------------------------------------------------------------------------------------- | ------------------- |
| [04 — Centralize shared domain primitives](<task 04 - shared domain primitives.md>)      | 01, 02              |
| [05 — Standardize data access and error handling](<task 05 - data access and errors.md>) | 01, 02, 04          |
| [06 — Refactor shared UI components](<task 06 - shared ui components.md>)                | 01, 02, 04          |
| [07 — Centralize routing and navigation](<task 07 - routing and navigation.md>)          | 01, 02              |

### C. Business features

Apply those conventions to Clinics, Activity and Summary.

| Task                                                                                | Direct dependencies |
| ----------------------------------------------------------------------------------- | ------------------- |
| [08 — Consolidate clinic persistence](<task 08 - clinic persistence.md>)            | 03, 04, 05          |
| [09 — Refactor clinic forms and state management](<task 09 - clinic form state.md>) | 06, 08              |
| [10 — Refactor monthly activity](<task 10 - monthly activity.md>)                   | 04, 05, 06, 07, 08  |
| [11 — Refactor monthly summary](<task 11 - monthly summary.md>)                     | 10                  |

### D. Templates and invoices

Separate private storage, document processing and interactive generation.

| Task                                                                                            | Direct dependencies |
| ----------------------------------------------------------------------------------------------- | ------------------- |
| [12 — Refactor private template infrastructure](<task 12 - private template infrastructure.md>) | 05, 08              |
| [13 — Refactor PDF processing and validation](<task 13 - pdf processing and validation.md>)     | 12                  |
| [14 — Refactor invoice generation and preview](<task 14 - invoice generation and preview.md>)   | 04, 06, 07, 08, 13  |

### E. Application state and sessions

Isolate drafts, session transitions and navigation after migrating their consumers.

| Task                                                                                                                | Direct dependencies |
| ------------------------------------------------------------------------------------------------------------------- | ------------------- |
| [15 — Refactor draft management](<task 15 - draft management.md>)                                                   | 09, 10, 14          |
| [16 — Refactor session lifecycle management](<task 16 - session lifecycle.md>)                                      | 07, 15              |
| [17 — Refactor navigation continuity and synchronization](<task 17 - navigation continuity and synchronization.md>) | 16                  |

### F. Consolidation

Check the resulting boundaries and assess the cost of future changes.

| Task                                                                                                          | Direct dependencies |
| ------------------------------------------------------------------------------------------------------------- | ------------------- |
| [18 — Enforce architecture and perform the final review](<task 18 - architecture checks and final review.md>) | 01–17               |

## Maintainability baseline

The initial review of `7f8a0b0` counted 110 application TypeScript files
(9,948 lines) and 55 application test files. The application count includes
shared UI and excludes tests, catalogue specimens, generated database types
and PDF fixtures. The review found no cycles in application imports. It found
business code importing the decimal input helper, routes importing other
routes' internals and multiple save implementations for Clinics.

At assignment time, compare the actual starting revision using the same scope.
For each design exercise in Task 18, identify which files a contributor must
read or edit and which tests protect that change. Use these paths alongside
the counts to judge whether a split helps maintenance.

## Review points

- **After 01** check the written standards against the approved design, using
  the clinic save and Activity calculation examples to catch unnecessary layers.
- **After 07** check that the shared contracts work for real consumers and that
  adding a destination has a predictable scope.
- **After 14** trace a clinic save through invoice generation and compare
  Activity with Summary before reorganizing session-wide state.
- **After 18** review the resulting architecture, outstanding trade-offs and
  evidence of behavior preservation.

## Validation

Use the [project checks](../../../AGENTS.md#validation) and the existing
[development workflow](../../development-workflow.md#validation-and-revision-changes).
Choose the execution level at assignment time. Task criteria describe the
additional evidence for the affected behavior. Reuse verified results where
applicable and keep execution details in the delivery record.

For affected UI, follow the [visual checks](../../development-workflow.md#visual-pr-evidence)
and exercise shared components in the live development catalogue and their
consumers. Use [synthetic signed-in sessions](../../supabase.md#local-signed-in-validation)
for private flows. Follow the [database rules](../../../supabase/AGENTS.md)
for integration work. Separate local checks from hosted checks and report any
coverage gaps explicitly.

## Completion criteria

- The 18 task specifications are satisfied under the applicable workflow.
  Existing user journeys remain usable, with no known unresolved regressions
  introduced by this milestone.
- Domain rules can be tested independently of React. Routes use supported
  module contracts. Clinic saves follow one production path. Session, draft
  and navigation responsibilities are separately testable.
- The final review compares the starting and ending dependency graphs,
  organization and change paths. It explains any remaining exceptions and
  material file growth without imposing file-count or line-count quotas.
- Current guidance and automated checks make these decisions discoverable
  without consulting delivery histories.
