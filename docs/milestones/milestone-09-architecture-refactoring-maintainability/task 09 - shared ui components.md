# Task 09 — Refactor shared UI components

Status: `done` — [PR #98](https://github.com/manromero/my-clinics/pull/98)

## Objective

Keep common controls consistent and accessible while reducing duplicated
behavior and preserving their existing appearance.

## Scope

Depends on Task 07. See the [milestone validation plan](readme.md#validation).

- Compare `TextInput`, `DateInput` and `Select`. Share control ID generation,
  help and error references, invalid state and label composition where the
  semantics match. Keep native input and selection behavior explicit.
- Consolidate the repeated load-and-retry behavior in Clinics, Activity and
  Summary. Retain the screen-specific Spanish messages and pending state.
- Inspect shared action styles, theme tokens and repeated overrides in
  `Button`, `IconButton` and `ActionLink`. Share stable patterns while keeping
  navigation and button semantics distinct. Avoid a universal control with
  mode flags or a file for each small fragment.
- Maintain [component reuse and catalogue conventions](../../architecture.md#component-reuse).
  Update affected specimens alongside their controls. No visual redesign.

## Acceptance criteria

- Test generated and supplied IDs, external descriptions, simultaneous help
  and errors, optional fields, keyboard operation and disabled or pending
  controls. References resolve once to the intended accessible descriptions.
- A retry invokes one refresh while pending and returns to a usable state
  after failure. Verify each affected screen still communicates its own error.
- Exercise the live catalogue and representative forms at desktop and mobile
  sizes. Compare focus, labels, wrapping, spacing and interaction states with
  the baseline. Explain any intentional differences between control variants.
