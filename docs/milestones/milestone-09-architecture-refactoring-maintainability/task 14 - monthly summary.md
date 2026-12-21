# Task 14 — Refactor monthly summary

Status: `done` — [PR #103](https://github.com/manromero/my-clinics/pull/103)

## Objective

Keep Activity and Summary consistent for a given period and clinic while
allowing each screen to present the information differently.

## Scope

Depends on Task 13. See the [milestone validation plan](readme.md#validation).

- Share monthly scope, validated group interpretation, money conversions and
  measure definitions. Preserve full-period totals independently of Activity
  pagination. Keep route-specific rendering and empty states local.
- Separate chart calculations from markup and use one breakdown model for
  desktop and mobile. Share filter or heading behavior only where it matches.
- Follow the [summary rules](../../requirements.md#monthly-summary) and
  [measure alignment](<../milestone-05-monthly-summary/task 03 - align activity and summary measures.md>).
  Keep the original signed net-minus-gross adjustment and current labels.
  Exclude annual reporting, settings and changes to saved calculations.

## Acceptance criteria

- Compare all five measures for identical URLs by period and clinic across
  Activity and Summary, including a month spanning multiple Activity pages.
  Test signed totals, zero values, large identifiers and precise cents.
- Include only clinics with saved rows in the chart and breakdown. Preserve
  inactive history and the empty selection after the last row leaves.
  Separate a failed group read from a valid empty month.
- Test chart widths for zero or negative totals, losses and a positive
  clinic exceeding the signed total. Verify links back to filtered Activity
  and inspect both layouts against [S04](../../screens.md#s04--monthly-summary).
