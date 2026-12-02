# Task 05 — PDF fill and flatten engine

Status: `done`

## Objective

Generate a faithful flattened PDF from actual template bytes and invoice values,
independently of the screen renderer and hosted integration.

## Scope and exclusions

Implement the minimal fill/flatten engine and meaningful synthetic PDF tests with
the already selected `pdf-lib` 1.17.1 and existing contracts/fixtures. No fake HTML invoice, shared PdfViewer, route renderer,
download UI, hosted fetching or generated invoice persistence/history.

## Dependencies

01 and 03 are complete. Reuse `invoiceFields` and input validation from
`src/app/(signed-in)/invoices/invoice-contracts.ts`, the five field names and byte
limit from `src/lib/templates/pdf-contract.ts`, the existing validator, and
`src/lib/templates/pdf-fixtures.ts`. `pdf-lib` is already pinned; do not repeat
library selection or rebuild template persistence. Use
[invoice rules](../../requirements.md#invoice-templates-and-generation),
[S05 output](../../screens.md#live-preview-and-download) and
[milestone sources](readme.md#source-references).

## Acceptance criteria

- Consume actual validated PDF bytes and input snapshot. Fill only `invoice_number`,
  `issue_date`, `gross_amount`, `withholding_amount`, `net_amount`. Clear defaults/
  residual values for missing/invalid inputs; calculated fields require valid gross.
- Preserve entered invoice zeros; format `dd/MM/yyyy` and Spanish money with two
  decimals/euro. Fixed 15% half-up withholding precedes subtraction, including
  0.10 → 0.02/0.08.
- Preserve appearance on every page, with visible Spanish accents/euro appearances,
  and flatten fields into fixed noneditable content. Add no watermarks, editable
  billing/concept/bank fields or fiscal/PDF-A claims.
- Reject corrupt/unreadable, encrypted/password, missing-name and wrong-type
  templates usefully. Failures do not return an earlier successful output as new.
  Expose a small input/output API usable by 06; its caller tracks snapshot
  freshness. Do not add a separate persistence or versioning subsystem.
- Verify actual synthetic multipage PDFs with accented/static text, euro symbols,
  default field values and partial/invalid inputs. Produce standalone PDF artifacts
  and open representative output; parsing bytes alone does not prove appearance
  or flattening.

## Validation

Run [application checks](readme.md#completion-and-validation) and focused engine
tests for rounding, cleared defaults, appearance/flattening and invalid bytes.
Render/inspect all pages of representative standalone PDFs; verify noneditable
fields. Record actual artifacts, source template, renderer and head, using
`chrome-screenshots` where Chrome captures supply visual evidence. UI layout review
does not apply; PDF visual review does. End-to-end browser download belongs to 06.

## Progress notes

2026-11-27: Reconciled at the user's request with completed tasks 01–03.
The selected library, input calculations, validation and synthetic template helper
already exist. Filling, appearance preservation and flattened output remain the
new work; they must still be independently tested, not inferred from validation.
No engine implementation or generated-output verification is claimed. Status
remains `pending`; the user accepted the rewritten definition on 2026-11-27.

Use existing application routes for any later integration. Do not restore the
invoice or clinic-template demonstration pages removed in tasks 01 and 03.

## Execution context

### Approved font decision

2026-11-29: The user requires a single PDF upload without a separate font file.
Preserve reusable original fonts; when the engine cannot reuse a target field's
font, use Helvetica for that generated field. Static text, logos and other
template content retain their original appearance. The user explicitly approved
this fallback. The minimal engine reuses the supported standard PDF font families
and reports substituted field names; arbitrary embedded/custom fonts are not
reconstructed. No additional upload, font asset or storage feature is introduced.

### Assignment and validation context

- Readiness: ready on 2026-11-29; approved criteria and dependencies 01/03 are
  available. Task 04 is also merged, but hosted integration remains outside scope.
- Branch: `feature/pdf-fill-flatten`; base `51761e38d6094ece4811c51a34127a8ade7506f1`
  from freshly fetched `origin/develop`. Initial checkout was clean.
- Reuse route-local `invoice-contracts.ts`, `src/lib/templates/pdf-contract.ts`,
  `pdf-inspection.ts`, `pdf-validation.ts` and `pdf-fixtures.ts`. Keep the new engine
  route-local unless actual shared usage requires extraction; shared library code
  must not import route files.
- Sources: requirements invoice rules and S05 output above, architecture and
  installed Next.js project-structure guide. Official pdf-lib references:
  [PDFForm](https://pdf-lib.js.org/docs/api/classes/pdfform) and
  [PDFTextField](https://pdf-lib.js.org/docs/api/classes/pdftextfield).
  Verify appearance and flatten behavior against pinned installed source as needed.
- Validation: lint, typecheck, format check, build and meaningful engine tests;
  standalone multipage artifacts with independent visual inspection of every page
  and structural verification of noneditable output. Use PDF skill for rendering,
  chrome-screenshots when Chrome supplies captures, github-pr for publication.
  No signed-in session, hosted mutation, UI route or download integration required.
- Constraints: only five invoice values are filled; preserve template content and
  appearance, clear invalid inputs, and return failures without stale output.
  Caller owns snapshot freshness. No additional persistence/versioning subsystem.
- Open product questions: none. Rendering tool availability must be checked during
  execution; unavailable required verification is a blocker, not an inferred pass.
- Correction rounds: 1 of 2 used. Native implementer/reviewer roles are available in
  the active session tool schema; sequential implementation and review required.

### Initial implementation

Implementation is published in [PR #75](https://github.com/manromero/my-clinics/pull/75)
at `c76c53e95f74c6c19b1af9e077677f5c2efc4e3c`. The implementer reports lint,
typecheck, formatting, production build and all 436 tests passing, including nine
engine tests. Standalone source/output PDFs and all 14 rendered pages were
inspected with Poppler 26.11.0; structural checks verify no remaining editable
widgets or AcroForm. Two inline contact sheets were retrieved and verified against
local captures. Rendered GitHub page inspection was unavailable because no CUA
browser was available. Detailed evidence is retained in the PR. Independent review
is pending; task remains `in_progress`, with 0 correction rounds used.

### Initial independent review and correction round 1

Review of `c9115a92b601f4b600d6d9d4803abd631fe7e922` independently passed all
required checks, 436 tests, fresh representative PDF rendering and structural
flattening checks. Blocking R1 remains open: effective default appearance inherited
from AcroForm is ignored, so a reusable Times-Italic font and red styling become
black Helvetica. The reviewer reproduced this with actual PDF bytes and rendered
both pages. No optional findings were reported. Correction round 1 of 2 starts;
preserve effective inherited font, color and size, add regression coverage and
independently recheck all affected output. Detailed evidence remains in PR #75.

### Clean re-review and delivery

2026-11-29: Independent re-review of
`e68e15f35e9af2e0517abf71acdfc5bd80356d53` verified R1 fixed using the reviewer's
original reproduction. All required checks passed independently, including all
439 tests across 54 files and 12 focused engine tests. The reviewer regenerated
and visually inspected all 26 pages from 13 source/output PDFs using Poppler
26.11.0 and verified no AcroForm or widget annotations remain in representative
outputs. No blockers, optional findings or required unperformed checks remain.
One automatic correction round was used. The coordinator verified the saved PR's
target, history and inline evidence, and inspected retrieved images.

Task and indexes are `done` for agent delivery in
[PR #75](https://github.com/manromero/my-clinics/pull/75). This final tracking update
receives separate documentation review. Human approval and manual merge remain
pending. PDF-only font fallback follows the user-approved decision above; browser
rendering of the GitHub PR was unavailable, while attachment retrieval and image
verification passed. UI preview/download integration remains task 06.
