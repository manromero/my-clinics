# Task 06 — Organize tests and shared testing utilities

Status: `done` — [PR #95](https://github.com/manromero/my-clinics/pull/95)

## Objective

Make tests easy to find by feature and keep them connected to the
production behavior they claim to cover.

## Scope

Depends on Task 05. See the [milestone validation plan](readme.md#validation).

- Separate the Activity pagination, write and owner-isolation scenarios in
  `auth-flow.test.ts` from OAuth, cookie refresh and session lifecycle tests.
  Keep the end-to-end authorization assertions across those boundaries.
- Keep focused tests beside their owners. Group cross-module scenarios by
  journey. Share repeated synthetic clients, session setup, dialogs and PDF
  fixtures where doing so reduces duplication. Keep helpers outside production
  import paths and retain [live catalogue validation](../../architecture.md#organization).
- Prefer controlled network or storage responses over replacing the logic
  under test. Identify clinic mocks that redirect saves to old actions for
  migration in Task 11. Keep test discovery aligned with file placement.

## Acceptance criteria

- Compare discovered cases with the Task 02 baseline and the regressions
  covered in Tasks 03–04. Account for every moved, combined or retired
  scenario by behavior. Run moved suites alone and together to detect leaked
  cookies, global mocks, timers or fixture state.
- A contributor can find Activity pagination coverage in the Activity tests
  and session rotation in the authentication tests. Both still exercise
  verified-owner requests and exact identifiers where applicable.
- No production module imports test helpers. Existing test commands discover
  the relocated cases. This task leaves product behavior unchanged.
