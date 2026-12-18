# Task 02 — Reinforce regression testing and validation

Status: `pending`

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
- Recheck the reported A → B → A invoice selection race and rejected replacement
  with a saved template. Record observed behavior separately from intended
  behavior. Product fixes to pre-existing issues require separate scope.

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
