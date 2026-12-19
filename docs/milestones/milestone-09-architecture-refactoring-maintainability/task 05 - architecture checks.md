# Task 05 — Enforce architecture boundaries during migration

Status: `done` — [PR #94](https://github.com/manromero/my-clinics/pull/94)

## Objective

Detect new dependency violations before structural changes begin. Allow the
existing application to pass while its documented exceptions are removed.

## Scope

Depends on Task 04. See the [milestone validation plan](readme.md#validation).

- Compare the Task 01 inventory with the tree after Tasks 03–04. Investigate
  unexpected differences before recording the initial exceptions. Use the
  existing lint or test commands so checks run locally and in normal application
  validation. Justify any extra tooling by a concrete coverage gap.
- Reject new application import cycles, dependencies from production
  `src/lib` into `src/app`, imports of another route's private implementation
  and dependencies from business rules into UI components. Check server and
  browser boundaries where reliably detectable. Prevent imports of retired
  implementations during their migration.
- Resolve relative imports, project aliases and re-exports consistently.
  Define the treatment of type-only imports, catalogue examples, tests and
  generated files. Keep legitimate shared route-group code usable.
- Record each existing exception by rule, importing module, target, reason
  and removal task. Examples include decimal parsing in Task 07, shared
  navigation in Task 10 and the Invoices import from Clinics in Task 11.
  Avoid directory-wide exemptions or an automatically regenerated baseline.
- Keep component extraction, cohesion, file size and abstraction choices in
  human review. Document how to run the checks and resolve a failure.
  Task 21 audits the resulting boundaries and remaining exceptions.

## Acceptance criteria

- The current tree passes with only individually explained exceptions.
  Controlled negative cases fail for each enforced rule and identify the
  offending path and dependency. Demonstrate a valid import that stays legal.
- Verify a new violation fails even if another is removed in the same change.
  Removing an exception makes reintroducing that dependency fail. Detect
  stale entries and remove them with the migration that resolves them.
- Show coverage for aliases, relative paths and a re-export. Document any
  technical limits and the corresponding review checks. No unrelated code
  moves, blanket exclusions or new workflow roles are required.
