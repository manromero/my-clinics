# Task 09 — Final evaluation and cleanup

Status: `in_progress` — [PR #88](https://github.com/manromero/my-clinics/pull/88)

## Objective

Decide which improvements to retain and remove all temporary measurement work.

## Scope

Compare available runs, revisit the three execution levels and document a short decision summary. Remove experiment-only tools, reports and monitoring instructions.

Exclude Task 09 from performance comparisons because its reasoning level differs. Present the findings and recommendations for discussion before removing any instrumentation.

After discussion the user retained all three levels and approved three changes before cleanup. Limit instruction reads to applicable sections, batch administrative updates and reuse verified deterministic results. Preserve independent review, required coverage and manual merge.

## Dependencies

Tasks 01–08 and available comparison runs from the [evaluation plan](readme.md#evaluation-plan).

## Acceptance criteria

- Record observed efficiency and quality changes, sample limitations and decisions to retain, adjust or revert each change. Identify conclusions that remain uncertain.
- Validate the three adjustments before cleanup. Check role and source selection, status transitions and reuse with matching, changed and missing evidence.
- Remove only experiment-owned scripts, local reports, generated files, temporary instructions and hooks. Preserve original Codex records, permanent checks and the aggregate decision summary.
- No ongoing measurement obligation, background job or runtime dependency remains.

## Validation

Reconcile cleanup against the Task 01 inventory. Inspect active instructions, scripts and CI for leftover references. Run applicable checks and verify a fresh assignment works without measurement tooling.
