# Task 18 — Refactor draft management

Status: `done` — [PR #107](https://github.com/manromero/my-clinics/pull/107)

## Objective

Let each form own one typed draft and make the rules for restoring or
discarding it explicit across navigation and session changes.

## Scope

Depends on Tasks 12, 13, 17. See the [milestone validation plan](readme.md#validation).

- Replace scattered string keys, prefix deletion and unchecked casts at form
  call sites with typed operations scoped to the current session, route,
  period, clinic and edit target as applicable. Keep the shared store small.
- Distinguish user input from transient feedback and retained operation
  identity. Keep a real local File only in memory. Keep generated PDF bytes,
  object URLs and upload capabilities out of restored form data.
- Preserve the existing [session continuity policy](<../milestone-06-production-readiness/task 04 - improve session checks on tab return.md>),
  bounded retention and focus behavior. Task 19 owns session eligibility and
  Task 20 owns history coordination. No persistent offline storage.

## Acceptance criteria

- Verify Clinics, Activity and Invoices across unmount, Back/Forward,
  filtering and return. A draft restores only to its intended context.
  Clearing an edit for ID 1 cannot clear ID 10. Saving or cancelling clears
  the correct draft while a failed save retains input.
- Restore a pending clinic operation and test lost responses, pending
  cleanup and a newer draft. Preserve a valid in-memory selection or request
  reselection when bytes are unavailable. Invoices reacquires current bytes.
- Test bounded eviction, sign-out, another account and a new sign-in by the
  same user. Delayed callbacks cannot reintroduce a retired draft. Inspect
  browser storage for absence of private form and file contents.
