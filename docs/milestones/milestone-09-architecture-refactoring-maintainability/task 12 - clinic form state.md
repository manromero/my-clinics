# Task 12 — Refactor clinic forms and state management

Status: `done` — [PR #101](https://github.com/manromero/my-clinics/pull/101)

## Objective

Make the clinic form understandable without studying the storage protocol
and make recovery states testable without mounting the entire screen.

## Scope

Depends on Tasks 09, 11. See the [milestone validation plan](readme.md#validation).

- Keep one create/edit form. Separate editing, template selection, deletion
  confirmation and save feedback where they form meaningful units. Remove
  production demo paths and obsolete persistence flags. Inline trivial markup.
- Model saving, committed outcomes, pending cleanup and newer local drafts
  with explicit transitions and valid state-specific data. Keep async work
  outside pure transitions. Distinguish cancellation from confirmed deletion.
- Preserve [field behavior](../../screens.md#clinic-form), chooser and drop,
  same-file reselection, focus, pending controls and retained real File
  objects. Continue to use the current continuity service until Task 18.

## Acceptance criteria

- Test transitions for save, double activation, failure, retry, lost response,
  cancel during recovery and restored drafts. A committed save stays successful
  when cleanup fails. A retry of that cleanup cannot submit a newer draft.
- Exercise creation and editing with and without a stored template. Check
  invalid selection, pending removal, a later selection finishing first and
  cancellation. Repeat the [Task 03 recovery case](<task 03 - invoice and template fixes.md>).
  Dismissing a rejected file preserves the previous intent and lets the user
  save other edits without removing a saved template.
- Verify linked-activity deletion refusal, confirmed deletion and returning
  focus on desktop and mobile. The form has no direct storage calls, legacy
  save selector or demo-only branch.
