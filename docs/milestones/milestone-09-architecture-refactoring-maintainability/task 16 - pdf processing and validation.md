# Task 16 — Refactor PDF processing and validation

Status: `done` — [PR #105](https://github.com/manromero/my-clinics/pull/105)

## Objective

Keep local inspection and authoritative PDF validation aligned and isolate
document rendering details from business rules and storage.

## Scope

Depends on Task 15. See the [milestone validation plan](readme.md#validation).

- Share the field contract and reusable inspection logic where runtime
  boundaries permit. Evaluate moving the inline worker program to a testable
  module. Preserve worker isolation, time and memory limits and bounded input.
  Keep advisory browser checks independent of server authorization.
- Separate text placement, font selection, flattening and library-specific
  workarounds within cohesive modules. Verify PDF.js assets and worker loading
  in development, production and relevant Node tooling.
- Preserve the [template requirements](../../requirements.md#invoice-templates-and-generation)
  and [fill and flatten behavior](<../milestone-07-invoices/task 05 - pdf fill and flatten engine.md>).
  Keep preview scheduling, invoice state and download controls in Task 17.

## Acceptance criteria

- Run the same synthetic PDFs through both validators. Exercise empty,
  corrupt, encrypted, missing and wrong-type fields, exactly 10,000,000 bytes
  and one byte over. Confirm useful rejection reasons, server hash and size
  checks and bounded worker failure.
- Open a real generated multipage fixture. Check accents, euro symbols,
  leading zeros, blank invalid fields, existing artwork, inherited fonts and
  flattened fields. A failed operation returns no previous output.
- Verify the production build can resolve the parser and preview assets
  and the Node import check still works. Document any necessary duplication
  imposed by runtime isolation and how parity is tested.
