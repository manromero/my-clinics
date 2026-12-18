# Task 03 — Fix stale invoice downloads and rejected template recovery

Status: `in_progress` — [PR #92](https://github.com/manromero/my-clinics/pull/92)

## Objective

Prevent a previous invoice from becoming downloadable during a new request.
Let someone discard a rejected template replacement and save other clinic edits
without losing the last accepted template choice.

## Scope

Depends on Task 02. See the [milestone validation plan](readme.md#validation).

For each defect, first reproduce it with a failing regression test against
the existing implementation. Keep the two fixes independently reviewable.
Leave the wider form and generation refactors to Tasks 12 and 17.

### Invoice generation

- Exercise `useInvoicePdf` through the invoice form. Complete generation for A,
  select B and return to A with identical inputs before B completes. Hold the
  second A request open. Match results to the current generation even when the
  input values and template revision repeat.
- Invalidate previous bytes and readiness immediately. Ignore stale successes
  and errors. Keep the preview and both download actions consistent with the
  [invoice contract](<../milestone-07-invoices/task 06 - live preview and download integration.md>).

### Rejected replacement

- In `ClinicTemplateField` and `ClinicForm`, edit a clinic with a saved
  template, change a clinic field and select a corrupt replacement. Show
  the rejection reason and allow explicit dismissal even when the saved
  filename is visible. Dismissing a rejection must never request removal.
- Restore the previous intent, including a valid staged file or a pending
  removal when applicable. Retain the other edits. Preserve the existing
  [template rules](../../requirements.md#invoice-templates-and-generation)
  for validation, cancellation and saving.

## Acceptance criteria

- Record the failing and passing results for both regressions. Use controlled
  completion order and distinct PDF bytes for the two A requests.
- During the second A request, neither download action can return the first
  PDF and the preview shows no stale document. After success, both downloads
  match the new preview. Check late B completion, current failure and retry.
- After dismissing the rejected replacement, `Guardar` saves the changed
  clinic fields with its original template. Confirm no upload of the rejected
  file or deletion of the saved template. Check cancellation, same-file
  reselection, no prior template and an existing staged change.
- Exercise the two user journeys with synthetic files. Retain the tests for
  later refactors and verify that no invoice rules or storage policies change.
