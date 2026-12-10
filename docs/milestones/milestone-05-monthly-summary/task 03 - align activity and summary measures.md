# Task 03 — Align Activity and Summary measures

Status: `in_progress`

## Objective

Give Activity and Summary consistent financial measures and show the monetary
IRPF adjustment in Activity instead of repeating the applied rate in its list.

## Scope

- Use these headline labels in order on both screens: `Facturación total`,
  `Ganancia bruta`, `Ajuste IRPF (15%)`, `Ganancia tras IRPF`, and `Registros`.
  Preserve the uppercase visual presentation of the cards.
- Add the missing Activity adjustment card. Calculate adjustments as saved net
  minus saved gross amounts, with negative amounts in red and a minus sign.
- Replace the Activity list's `IRPF aplicado` rate with the monetary
  `Ajuste IRPF (15%)` on desktop and mobile, including calculation details.
- Normalize corresponding Summary breakdown labels. Preserve filters, stored
  rates, signed calculations, pagination, editing, and existing data.
- No schema changes, settings changes, or unrelated redesign.

## Dependencies

- Existing saved Activity and Summary totals and list components.
- [Architecture](../../architecture.md), [screen references](../../screens.md),
  and [Alexandria](../../screens/alexandria/DESIGN.md).

## Acceptance criteria

- Both screens show the same five labels and values for the same scope.
- Gross earnings of 100 and net earnings of 85 show an adjustment of −15 euros
  in red. Negative gross earnings preserve the signed inverse adjustment.
- Activity rows show their saved net minus gross monetary adjustment rather
  than an applied-rate percentage in both responsive presentations.
- All five cards and the changed list are readable on desktop and mobile.
- Present desktop and mobile screenshots of both screens to the user before
  creating a PR or dispatching independent review.

## Validation

Run `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, and `pnpm build`, plus
relevant existing tests. Verify signed, zero, empty and filtered measures using
synthetic hosted data and inspect all four screenshots with `chrome-screenshots`.

## Execution context

- Ready: clean checkout, both ordinary validation accounts and their active
  owned synthetic clinics verified on the approved hosted development project.
- User explicitly authorized restoring remote `develop` from `main` and working
  directly on `develop`, without a feature branch. Restoration completed.
- Branch/base: `develop`, `f1a667ea853c71cbfe587d8e233827edc696fc5f`.
- Relevant sources: Activity `activity-results.tsx` and `activity-list.tsx`;
  Summary `summary-view.ts`, `summary-results.tsx`, `summary-breakdown.tsx`.
- Current Summary already calculates its adjustment as net minus gross. Reuse
  shared logic where appropriate without importing one route from another.
- The requested 15% card caption supersedes the older screen guidance for this
  presentation task; calculations must still use saved amounts and rates.
- Follow [local signed-in validation](../../supabase.md#local-signed-in-validation)
  independently for implementer and reviewer. Node needs `--use-system-ca` in this
  execution environment; never disable certificate verification.
- The user approved the refreshed screenshots and authorized continuation in
  chat. Commit, publication and independent review may now proceed.
- Because the user explicitly chose direct work on `develop`, the delivery PR
  compares `develop` against `main`. This is a branch-workflow exception for the
  current assignment, not authorization to merge or perform a release.
- Correction count: 0. Implementation validated; independent review has not
  started and awaits the user's screenshot approval.

## Progress notes

Assignment and the branch exception were approved in chat. Required native
implementer and reviewer roles are available in the active session.

The implementer completed shared monthly measures and cards, the monetary
Activity adjustment in desktop and mobile layouts, and matching Summary labels.
`pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm build`, and all 451 tests
passed. Initial type/format issues were corrected before final validation.

Signed-in production validation confirmed matching Activity and Summary totals
for the same period and clinic scope, signed inverse adjustments, zero and empty
periods, mobile filter application, context-preserving navigation, and reload.
Four desktop/mobile screenshots were captured and inspected using
`chrome-screenshots`; desktop CSS viewport was 1440 × 1000, mobile 390 × 844,
both at DPR 1. Evidence is retained outside Git with capture metadata and source
hashes for this uncommitted implementation. Five exact temporary synthetic
fixtures were removed and their absence verified; task-owned browser/server
processes were stopped.

Work remains uncommitted on `develop`, with no implementation push, PR, or
independent review. User screenshot approval is the next required step.

The user subsequently requested `(15%)` in all adjustment titles, matching the
headline cards. Apply `Ajuste IRPF (15%)` to Activity desktop/mobile labels and
the Summary breakdown, then refresh affected evidence before requesting approval.
This is a user-requested refinement before review; correction count remains 0.

Refinement completed and all four captures refreshed and inspected. Mobile
Activity evidence now expands a percentage-mode row, showing the retained clinic
percentage alongside `Ajuste IRPF (15%)`. Lint, typecheck, formatting, production
build and nine affected tests passed. Signed, zero, empty and filtered checks and
mobile navigation passed again. Temporary fixtures and task processes were
cleaned. Screenshot approval remains pending; no PR or review has started.

The user approved the refreshed screens with "Genial, adelante". Publication
and initial independent review are now authorized. Correction count remains 0.
