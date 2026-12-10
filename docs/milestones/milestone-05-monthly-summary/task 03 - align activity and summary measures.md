# Task 03 — Align Activity and Summary measures

Status: `done`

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
- Register the new shared `MonthlyTotalCards` in the development component
  catalogue with its own specimen page. Demonstrate ordinary totals, negative
  and inverse adjustments, and zero totals using synthetic in-memory examples.
  Keep the index link and development-only access consistent with the catalogue.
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
- The catalogue links to a working `MonthlyTotalCards` page on development;
  examples use the real shared component with unique heading IDs and remain
  readable on desktop and mobile. The index and specimen return 404 in production.
  Validate the demonstration live rather than adding catalogue unit tests.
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
- Correction count: 0. Initial delivery and the user-requested catalogue
  addition both passed independent review with no findings.
- Continuation baseline: `ce6618e94fae8de1a52bc9e3750fa36871ad3d67`, clean
  `develop` synchronized with the remote. PR #79 is open and ready for review;
  preserve its existing state and review history when updating it.
- Catalogue references: `src/app/components/page.tsx`, `catalogue.tsx`, and the
  `surface` page/specimen. The route bypasses authentication only in development
  and returns 404 before rendering in production through `src/proxy.ts`.

## Progress notes

The user approved the assignment, direct-`develop` branch exception, and refreshed
screenshots before publication and review. A pre-review refinement added `(15%)`
to all adjustment titles, including desktop/mobile tables and calculation
details. The saved net-minus-gross calculation and stored rates are unchanged.

[PR #79](https://github.com/manromero/my-clinics/pull/79) contains the implementation
at `f0d8e31b11b70a15965eb0d10d6e99848257c153`, approved inline screenshots and detailed
validation. All eight captured application files match that commit. The saved
attachments were retrieved as PNGs with identical dimensions and hashes to the
inspected local evidence.

The separate native reviewer independently inspected code and the live signed-in
production application at that head against base
`f1a667ea853c71cbfe587d8e233827edc696fc5f`. Lint, typecheck, formatting, production
build and the full suite of 455 tests passed. Documentation links resolve.
Review concluded with no blocking or optional findings and no correction rounds.

Both roles verified matching five totals for the same period and clinic scope,
signed inverse adjustments, zero/empty periods, mobile filtering and details,
context-preserving navigation, and reload. The reviewer also checked edit/cancel.
Each role independently captured and inspected desktop and mobile at measured
1440 × 1000 and 390 × 844 CSS viewports, DPR 1. Temporary fixtures were removed,
their absence verified, and task-owned browser/server processes stopped.

Evidence uses narrow CSS emulation without touch or mobile browser identity.
Transient loading/outages were not forced, pagination was inspected rather than
populated with over 50 rows, and rendered GitHub attachments were not checked in
an authenticated browser. Detailed checks, independent findings, capture metadata
and limitations are retained in the PR.

The initial delivery and administrative update passed independent review at
`ce6618e94fae8de1a52bc9e3750fa36871ad3d67`. No merge, release or deployment occurred.

The user requested adding the new shared component to the development screens.
The addition at `d7bffffd51749157baf1c6c8497b9e26723c2d30` registers
`/components/monthly-total-cards` with ordinary, inverse and zero totals, plus its
index entry. A route-local wide Catalogue option gives the five-card specimen
adequate desktop space while preserving existing default layouts. No Activity,
Summary, shared component, calculation or proxy code changed in this addition.

Both roles passed lint, typecheck, formatting, production build and four existing
measure tests. They independently exercised the real development page rather than
adding catalogue unit tests. Index, anchor and back navigation, unique heading
IDs, expected signs and readable layouts at 1440 × 1000 and 390 × 844 passed.
Existing Surface layout and actions remained intact. The reviewer verified HTML
and Flight requests return 404 in production for both the index and new page.
Two additional inline screenshots were retrieved and verified; previous evidence
and review history remain in the PR.

The same reviewer independently inspected the catalogue addition against
`ce6618e94fae8de1a52bc9e3750fa36871ad3d67` and concluded clean, with no blocking or
optional findings. Task-owned browser/server processes were stopped; no database
writes were needed. The task is ready for human acceptance, with manual merge
pending. No correction rounds were consumed.
