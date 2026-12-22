# Task 15 — Refactor private template infrastructure

Status: `done` — [PR #104](https://github.com/manromero/my-clinics/pull/104)

## Objective

Make the trusted private-template lifecycle auditable by separating
authorization, database operations, object storage and recovery.

## Scope

Depends on Tasks 08, 11. See the [milestone validation plan](readme.md#validation).

- Refactor the responsibilities inside `templateInfrastructure`. Keep the
  service API small. Type RPC inputs and validate returned states, ownership,
  object identity, revisions and outcomes at the boundary.
- Isolate privileged credentials and server-only storage calls. Preserve
  bounded reads, deadlines, validation leases and guarded deletion of the
  affected UUID. Keep integration points used by the Node validation tools.
- Respect the [storage decision](../milestone-07-invoices/template-storage-decision.md)
  and [operating guide](../milestone-07-invoices/template-storage-runbook.md).
  Keep one private bucket, one immutable upload, server validation of those
  bytes and atomic association. No new grants, collector, retention guarantee,
  bucket migration or PDF parser redesign.

## Acceptance criteria

- Verify guarded access for owner, different owner and signed-out calls.
  Reject stale associations. Confirm private, uncached reads and that no
  privileged credential reaches a browser payload or diagnostic.
- Exercise mismatched byte identities, failed uploads, expired reservations,
  lost validation leases, revision conflicts, uncertain commits and replayed
  request IDs. Preserve the winning association and recorded outcome.
- Test cancellation, replacement, removal and deletion during cleanup failure.
  Only the affected terminal object may be removed. Repeating cleanup cannot
  change a committed save or delete the current template.
- Verify app and Node entry points. Distinguish controlled transport tests
  from actual authorized Storage and database verification.
