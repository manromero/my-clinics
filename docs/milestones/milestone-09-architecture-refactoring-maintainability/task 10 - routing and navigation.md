# Task 10 — Centralize routing and navigation

Status: `done` — [PR #99](https://github.com/manromero/my-clinics/pull/99)

## Objective

Make the cost of adding a signed-in destination predictable and remove
dependencies from authentication and shared navigation into feature routes.

## Scope

Depends on Task 07. See the [milestone validation plan](readme.md#validation).

- Centralize destination identity, paths, Spanish labels, availability and
  monthly navigation semantics. Share active-route recognition between
  navigation and history handling. Keep the existing order and visible routes.
- Give login and the OAuth callback a shared destination resolver independent
  of Activity view internals. Move sign-out ownership out of Clinics.
- Preserve canonical year, month and clinic selection. Keep page-specific
  pagination within Activity. Reuse shared period helpers and distinguish
  missing, invalid and repeated parameters.
- Keep the Proxy matcher statically analyzable and test its coverage of the
  signed-in destinations. Retain the development-only catalogue and server
  authorization. Leave session lifecycle and cache coordination to Tasks 19–20.

## Acceptance criteria

- Trace a hypothetical destination addition through the definitions and
  checks without shipping a new route. A missing protected destination in
  the matcher is detectable by a test.
- Check root entry, signed-in and signed-out login, successful callback,
  cancellation and sign-out. Verify Activity remains the initial destination
  for the Madrid month and the production catalogue returns 404.
- Verify Activity ↔ Summary navigation preserves a valid scope after visiting
  Clinics or Invoices. Review [the existing entry and navigation behavior](../milestone-06-production-readiness/readme.md).
  Neither login nor the shared shell imports a feature's private files.
  Remove the corresponding Task 05 exceptions.
