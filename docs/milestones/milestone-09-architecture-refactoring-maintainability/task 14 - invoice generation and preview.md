# Task 14 — Refactor invoice generation and preview

Status: `pending`

## Objective

Make it clear which inputs and template produced a downloadable invoice
and keep generation state independent of the form layout.

## Scope

Depends on Tasks 04, 06, 07, 08, 13. See the [milestone validation plan](readme.md#validation).

- Separate input validation, invoice arithmetic, private template retrieval,
  filling, preview rendering and download according to their responsibilities.
  Replace positional snapshot decoding with named typed values.
- Model current work, readiness and failure explicitly. Handle cancellation,
  retries, input changes, template revision changes and late responses.
  Distinguish the identity of a request from the values entered by the user.
- Preserve [S05](../../screens.md#s05--invoices) and the
  [preview contract](<../milestone-07-invoices/task 06 - live preview and download integration.md>).
  Keep automatic partial preview, both download controls, local processing
  and in-memory bytes. No invoice history, numbering service or new user step.

## Acceptance criteria

- Test invoice calculations without React or a PDF. Preserve leading zeros,
  valid calendar dates, fixed 15% withholding rounded before subtraction
  and Spanish formatting. The €0.10 example yields €0.02 and €0.08.
- Check empty and inactive clinics, unavailable templates, rapid changes,
  delayed successes and errors, retry and cross-tab replacement or removal.
  Verify both buttons refer to the current complete document. Track the
  A → B → A case against Task 02 and flag any pre-existing discrepancy.
- Verify partial input clears invalid fields. A current render failure
  disables download while retaining inputs. Readiness does not depend on
  a new viewer callback. Open a download and check its contents and filename.
- Check release of workers, listeners, object URLs and private references
  on unmount or account change. Restore raw drafts only.
