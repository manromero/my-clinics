# Task 06 — Validation and independent review

Status: `in_progress` — [PR #85](https://github.com/manromero/my-clinics/pull/85)

## Objective

Focus independent review on defects and avoid duplicate deterministic checks.

## Scope

Define validation responsibilities by level and how to verify prior results against the delivered revision.

## Dependencies

Task 05 routing. Support local results before Task 08 automation.

## Acceptance criteria

- Reuse trustworthy passing results only when inputs, environment and revision are applicable. Rerun affected checks for changes, stale evidence or uncertainty. Missing required validation prevents readiness.
- Reviewers inspect the diff and independently test relevant behavior, edge cases and regressions. Preserve escalation for unresolved blockers.
- Allow a narrow diff, format, link and consistency check for tracking-only edits after review. Changes to criteria, code or configuration require appropriate renewed review.

## Validation

Exercise unchanged results, a stale build, a tracking-only update and a behavior change. Verify the last case cannot inherit approval from the earlier revision.

## Progress notes

Pending.
