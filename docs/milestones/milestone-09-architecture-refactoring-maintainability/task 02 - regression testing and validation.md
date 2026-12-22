# Task 02 — Reinforce regression testing and validation

Status: `done` — [PR #91](https://github.com/manromero/my-clinics/pull/91)

## Objective

Establish reproducible checks before changing implementation boundaries so
a regression can be distinguished from an existing issue.

## Scope

Depends on Task 01. See the [milestone validation plan](readme.md#validation).

- Map the [accepted examples](../../requirements.md#accepted-examples) to
  existing unit, integration, SQL and live evidence. Fill the most important
  gaps with synthetic characterization tests. Cover sign-in/out and account
  changes, clinic CRUD, template replacement and recovery, Activity edits and
  deletion, monthly totals, invoice download and browser history.
- Assess Playwright against existing browser tooling and fixture support.
  Automate stable critical journeys where practical. Keep repeatable manual
  steps for gaps and separate credential-free checks from authorized hosted work.
- Reproduce and correct the Node 24 import failure in the template tools.
  Exercise the real module chain from `infrastructure.ts` through
  `pdf-validation.ts` to `pdf-contract` under the repository's server conditions.
  Keep this limited to runtime compatibility and a regression check.
- Document how to reproduce the A → B → A invoice race, a rejected replacement
  with a saved template and incomplete clinic or template reads under a row
  cap. Record expected outcomes and the synthetic inputs needed to verify
  them. [Task 03](<task 03 - invoice and template fixes.md>) and
  [Task 04](<task 04 - clinic and template pagination.md>) own the regression tests and fixes.

## Acceptance criteria

- A contributor can repeat the baseline checks and identify which risks are
  covered locally, which require a [synthetic account](../../supabase.md#local-signed-in-validation)
  and which remain unverified. Include pending, failure and retry cases.
- A local Node import test catches an unresolved dependency without reading
  credentials, making network requests or starting a disposable project.
  Confirm the actual import succeeds after correction.
- Demonstrate a representative regression is detected with a controlled
  negative case. Avoid encoding known defects as expected behavior.
- Record the browser tooling decision and remaining gaps. No real data,
  production deployment or alteration of the workflow roles is involved.
