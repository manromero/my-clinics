# Task 08 — Automated deterministic checks

Status: `in_progress` — [PR #87](https://github.com/manromero/my-clinics/pull/87)

## Objective

Move repeatable checks into reusable commands and CI with concise output.

## Scope

Group application checks using pnpm and add documentation checks for formatting, links and tracking consistency. Connect applicable commands to PR validation alongside existing database checks.

## Dependencies

Tasks 04–07 define applicable checks and evidence.

## Acceptance criteria

- Run lint, typecheck, formatting, tests and build when applicable. Provide a focused documentation path. Associate CI results with the tested revision.
- Summarize passing checks and expose actionable failures. Failed or skipped checks cannot appear as passes. Keep temporary measurement out of scripts intended for permanent use and out of CI.

## Validation

Run the application and documentation paths. Exercise a broken link and a failing check in isolation. Verify exit codes, diagnostics and the revision reported by CI.

## Progress notes

Pending.
