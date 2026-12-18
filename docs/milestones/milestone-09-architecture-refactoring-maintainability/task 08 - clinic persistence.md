# Task 08 — Consolidate clinic persistence

Status: `pending`

## Objective

Give every consumer a clear way to read clinics and one production save
operation that handles clinics with and without a PDF.

## Scope

Depends on Tasks 03, 04, 05. See the [milestone validation plan](readme.md#validation).

- Trace creation and editing through `ClinicForm`, the legacy create/update
  actions and the atomic template flow. Carry required validation and
  authorization into the live path before removing superseded actions,
  unused callbacks and mocks that redirect saves to old implementations.
- Make clinic rules independent of FormData and React. Expose appropriate
  projections for clinic management, invoice selection and monthly filters.
  Keep exact IDs, normalized names, revision checks and consistent pagination.
- Replace repeated linear searches for template metadata with keyed lookups.
  Bound metadata requests and handle missing or inconsistent data explicitly.
  Keep existing column grants and owner-scoped reads.
- Preserve [clinic behavior](../../requirements.md#clinics), the
  [atomic save contract](<../milestone-07-invoices/task 04 - clinic template persistence.md>)
  and [deletion constraints](<../milestone-04-monthly-activity/task 07 - delete clinics without activity.md>).
  Task 09 owns form state and Task 12 owns storage internals.

## Acceptance criteria

- Exercise create and edit with keep, replace and remove through the same
  production path. Include a plain save, duplicate normalized names, 200
  Unicode code points, invalid percentages, owner change and revision conflict.
- Simulate a lost commit response. Retry resolves the recorded operation
  without duplicate creation or overwriting another edit. Deletion remains
  blocked by saved activity and only the affected file is eligible for cleanup.
- Simulate a response cap below the fixture count. Every consumer obtains
  its full intended set, including inactive clinics and exact large IDs.
  Confirm all affected views are invalidated on success.
- Check imports and test doubles for obsolete paths. Invoices reads its
  projection without importing from the Clinics route.
