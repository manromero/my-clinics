# Task 11 — Consolidate clinic persistence

Status: `done` — [PR #100](https://github.com/manromero/my-clinics/pull/100)

## Objective

Give every consumer a clear way to read clinics and one production save
operation that handles clinics with and without a PDF.

## Scope

Depends on Tasks 04, 06, 07, 08. See the [milestone validation plan](readme.md#validation).

- Trace creation and editing through `ClinicForm`, the legacy create/update
  actions and the atomic template flow. Carry required validation and
  authorization into the live path before removing superseded actions,
  unused callbacks and mocks that redirect saves to old implementations.
- Make clinic rules independent of FormData and React. Expose appropriate
  projections for clinic management, invoice selection and monthly filters.
  Preserve exact IDs, normalized names and revision checks.
- Reuse the complete reads and bounded metadata lookups established in
  [Task 04](<task 04 - clinic and template pagination.md>). Consolidate mapping by
  identifier where duplication remains. Keep existing column grants and
  owner-scoped reads.
- Preserve [clinic behavior](../../requirements.md#clinics), the
  [atomic save contract](<../milestone-07-invoices/task 04 - clinic template persistence.md>)
  and [deletion constraints](<../milestone-04-monthly-activity/task 07 - delete clinics without activity.md>).
  Task 12 owns form state and Task 15 owns storage internals.

## Acceptance criteria

- Exercise create and edit with keep, replace and remove through the same
  production path. Include a plain save, duplicate normalized names, 200
  Unicode code points, invalid percentages, owner change and revision conflict.
- Simulate a lost commit response. Retry resolves the recorded operation
  without duplicate creation or overwriting another edit. Deletion remains
  blocked by saved activity and only the affected file is eligible for cleanup.
- Run the Task 04 regression cases through the consolidated read paths.
  Compare each consumer's results with its intended clinic set and confirm
  all affected views are invalidated on a successful write.
- Check imports and test doubles for obsolete paths. Invoices reads its
  projection without importing from the Clinics route. Remove the related
  Task 05 exception.
