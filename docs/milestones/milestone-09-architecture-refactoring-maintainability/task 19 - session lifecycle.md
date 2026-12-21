# Task 19 — Refactor session lifecycle management

Status: `done` — [PR #108](https://github.com/manromero/my-clinics/pull/108)

## Objective

Make the rules for showing, checking and concealing signed-in content
independently understandable and testable.

## Scope

Depends on Tasks 10, 18. See the [milestone validation plan](readme.md#validation).

- Extract session responsibilities from `SignedInHistoryGuard`. Model
  eligibility, expiration, uncertain document restoration, renewal, failures,
  sign-out and generation changes explicitly. Keep transition logic separate
  from timers, browser subscriptions, network calls and presentation.
- Preserve the [session policy](<../milestone-06-production-readiness/task 04 - improve session checks on tab return.md>),
  existing server authorization, HttpOnly credentials and owner isolation.
  Browser markers can guide presentation only. Keep the current generation
  fence and safe recovery for unavailable or corrupt storage.
- Preserve the draft invalidation contract from Task 18. Keep history and
  data refresh scheduling for Task 20. No provider, polling, timeout-policy
  or public caching changes.

## Acceptance criteria

- Test transitions without rendering the entire shell. Verify initial
  hydration, routine focus, visibility changes, offline recovery, expiry
  during a pending check and overlapping verification events.
- Valid established sessions remain usable during eligible background checks.
  Expired or uncertain sessions conceal private content until verified.
  A failed check offers accessible retry without revealing private content
  or discarding a recoverable draft.
- Exercise sign-out across tabs, account change and same-user re-login.
  Delayed responses cannot revive retired content, drafts or private files.
  Check unavailable, corrupt and full local storage without reload loops.
- Verify protected server reads and writes independently of browser state.
  Check real desktop and mobile return behavior in a production build.
