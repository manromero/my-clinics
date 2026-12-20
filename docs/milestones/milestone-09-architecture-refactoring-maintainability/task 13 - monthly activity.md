# Task 13 — Refactor monthly activity

Status: `done` — [PR #102](https://github.com/manromero/my-clinics/pull/102)

## Objective

Separate Activity calculations, persistence and editing from the screen so
a change to one is understandable and testable in isolation.

## Scope

Depends on Tasks 07, 08, 09, 10, 11. See the [milestone validation plan](readme.md#validation).

- Give the Activity module ownership of drafts, validation, exact previews
  and server operations. Keep URL resolution, streaming and action entry
  points close to the route. Keep SDK mapping out of display models.
- Separate form state and create/edit/delete coordination from results
  presentation. Use named measures instead of parallel positional arrays for
  cells, alignment and monetary values. Share row interpretation across
  desktop tables and mobile cards.
- Distinguish the initial default for new rows from each row's saved
  percentage and IRPF. Preserve [Activity rules](../../requirements.md#activity)
  and the [current five measures](<../milestone-05-monthly-summary/task 03 - align activity and summary measures.md>).
  Leave editable defaults and new persistence policies out of scope.

## Acceptance criteria

- Test rules without React and compare exact previews with persisted examples
  for percentage and direct entries, negative amounts, zero and signed ties.
  Preserve rates on ordinary edits. A clinic change uses the new percentage
  and the original IRPF. Verify inactive clinic restrictions.
- Verify default date and last successfully used clinic, retained failed
  submissions, confirmed deletion and moving a row outside the current filter
  or month. Check focus and feedback in both layouts.
- Exercise multiple pages, equal dates, capped responses and a last-page
  deletion. Ordering stays deterministic and totals cover the complete
  filtered month. Successful writes refresh Activity and Summary.
