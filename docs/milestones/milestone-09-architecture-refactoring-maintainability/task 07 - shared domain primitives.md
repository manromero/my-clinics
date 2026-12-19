# Task 07 — Centralize shared domain primitives

Status: `done` — [PR #96](https://github.com/manromero/my-clinics/pull/96)

## Objective

Give Clinics, Activity, Summary and Invoices consistent representations of
money, rates, identifiers and dates without coupling business code to React.

## Scope

Depends on Task 06. See the [milestone validation plan](readme.md#validation).

- Move decimal parsing out of the internals of `DecimalInput`. Group related
  pure operations by concept and reuse them from the control and business
  modules. Preserve empty and incomplete edits separately from invalid values.
- Use bigint cents for internal money and integer basis points for rates.
  Convert external decimal strings and serialized values explicitly, keeping
  signed half-up rounding exact. Preserve the different Activity and invoice
  policies in [the requirements](../../requirements.md#currency-and-rounding).
- Validate database IDs as exact positive bigint strings. Distinguish clinic
  IDs, activity IDs, revisions and template UUIDs where confusion is possible.
- Share calendar validation, Madrid date selection and period arithmetic.
  Preserve ISO calendar dates and the invoice entry format through adapters.
  Migrate current primitive consumers without reorganizing entire screens.

## Acceptance criteria

- Pure tests cover comma and dot input, incomplete edits, signed zero,
  negative half-cent ties, maximum percentage and IDs beyond JavaScript's
  safe integer range. Reject invalid precision and out-of-range values.
- Check leap days, invalid dates, year transitions and a Madrid month
  boundary from another timezone. Round-trip a date without changing its day.
- Compare the [accepted examples](../../requirements.md#accepted-examples)
  with the existing SQL expectations and TypeScript results. A €0.10 invoice
  retains €0.02 and pays €0.08. Activity rounds gross and then net per row.
- Domain code has no dependency on field internals. Remove the corresponding
  Task 05 exceptions. No stored values, SQL formulas or independently fixed
  invoice rates change.
