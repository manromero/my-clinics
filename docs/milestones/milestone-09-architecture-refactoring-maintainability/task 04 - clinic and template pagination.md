# Task 04 — Read all clinics and template metadata

Status: `done` — [PR #93](https://github.com/manromero/my-clinics/pull/93)

## Objective

Ensure Clinics and Invoices show every eligible clinic with the right template
even when the service limits the number of rows in each response.

## Scope

Depends on Task 03. See the [milestone validation plan](readme.md#validation).

- Reproduce truncation in `listClinics` with a controlled response cap. Cover
  each read independently, including `clinics`, `clinic_templates` and
  `template_save_requests`. A missing association and an incomplete response
  must be distinguishable.
- Read pages in a stable, unique order. Continue until exhaustion even when a
  nonempty page is shorter than requested. Guard against a cursor that makes
  no progress. The monthly clinic reader provides an existing example.
- Bound the ID lists used for metadata requests and paginate within batches
  where necessary. Match records by exact identifiers and handle sparse,
  out-of-order results. Preserve current owner restrictions and column grants.
- Keep the existing screens, filters, ordering and public read contract.
  Follow the [clinic](../../requirements.md#clinics) and
  [invoice rules](../../requirements.md#invoice-templates-and-generation).
  Task 11 owns the wider read and write consolidation. No new UI pagination,
  schema change, permission change or increase to the service cap is needed.

## Acceptance criteria

- Show a failing test before the fix and a passing test afterwards. Simulate
  a cap of two rows with at least five clinics. Check empty, exact-multiple
  and partial final pages, multiple metadata batches and large bigint IDs.
- Compare the full ordered clinic lists in Clinics and Invoices with the
  fixture, including inactive clinics and clinics with no template. Each
  clinic appears once. A template on the last page has the correct ID and
  filename even if earlier clinics lack templates.
- A failed later page, repeated cursor or missing filename for a linked
  template produces a recoverable load failure. Never present partial results
  as a complete list or silently treat an unreadable link as no template.
- Verify account isolation and keep the regression coverage for Task 11.
  Use controlled fixtures without changing a hosted service's settings.
