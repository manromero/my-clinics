# Task 20 — Refactor navigation continuity and synchronization

Status: `done` — [PR #109](https://github.com/manromero/my-clinics/pull/109)

## Objective

Keep navigation responsive while making history restoration, data freshness
and session eligibility separate, coordinated responsibilities.

## Scope

Depends on Task 19. See the [milestone validation plan](readme.md#validation).

- Complete the separation of `SignedInHistoryGuard`, history scroll/focus
  handling, destination loading, prefetch and data invalidation. Reuse the
  route definitions and session decisions from Tasks 10 and 19.
- Distinguish same-document history from restored browser documents. Keep
  bounded history metadata, local retry, draft continuity and a stable shell.
  Review event subscription lifetimes, timer disposal and cancellation.
- Distinguish same-tab action invalidation from known cross-tab data changes.
  Deduplicate refreshes and keep changes received during an active refresh.
  Preserve the [navigation and prefetch behavior](../milestone-06-production-readiness/readme.md).
  Exclude a new cache system or relaxed session guarantees.

## Acceptance criteria

- Compare representative cold, repeat and throttled transitions before and
  after in a production build on desktop and mobile. Check visible loading,
  request counts, focus, scroll, draft contents and URL scope. Investigate
  repeated refreshes or loss of the signed-in shell.
- Exercise Back/Forward, same-URL history, suspended document return,
  reconnect and navigation during slow responses. Stale completions cannot
  override the current destination or another session.
- Verify a write in the same tab, a write in another tab and a second change
  arriving while refresh is pending. Check all affected views, including
  invoice template changes. Routine focus without a known change does not
  force an extra data refresh.
- Verify mount, cleanup and remount leave one effective handler per event
  and no stale timer or subscription changing the current view.
