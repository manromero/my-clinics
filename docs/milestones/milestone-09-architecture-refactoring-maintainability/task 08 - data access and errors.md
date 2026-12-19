# Task 08 — Standardize data access and error handling

Status: `done` — [PR #97](https://github.com/manromero/my-clinics/pull/97)

## Objective

Make data access, authorization, error handling and transformations
predictable across features while keeping the integration small.

## Scope

Depends on Task 07. See the [milestone validation plan](readme.md#validation).

- Establish a typed result convention for expected failures and an explicit
  distinction between a successful empty result, invalid external data,
  permission loss, conflicts and unavailable services. Keep unexpected errors
  diagnosable without logging credentials, PDF contents or private records.
- Establish client creation and configuration boundaries for render reads,
  writable actions, handlers and privileged template operations. Keep secret
  configuration server-only. Preserve redirects and other framework control flow.
- Demonstrate the conventions on a representative existing query and write.
  Validate external shapes before mapping to the domain. Isolate unavoidable
  Supabase type overrides and document their limits.
- Use the capped reads from Task 04 to specify pagination, exact IDs,
  per-operation authorization and invalidation conventions for later tasks.
  Keep specific queries and business rules with their owners. Avoid a
  generic repository framework.

## Acceptance criteria

- Controlled responses distinguish empty, malformed, denied, conflicting
  and unavailable outcomes without leaking technical details to Spanish UI.
  Verify existing sign-in redirection and recovery with a retained draft.
- Trace a read and a write from their authorized entry points to the SDK and
  back. Database row types and raw SDK errors stay out of presentation APIs.
- Verify missing configuration fails safely and browser code cannot import
  privileged configuration. Preserve the [Supabase boundaries](../../architecture.md#supabase-boundaries)
  and existing grants. No schema or permission change is required.
