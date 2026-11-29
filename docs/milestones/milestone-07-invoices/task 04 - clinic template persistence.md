# Task 04 — Clinic template persistence

Status: `done`

## Objective

Connect the existing clinic form to the private template lifecycle delivered by
02 and the local file field/validation delivered by 03. Saving a clinic makes its
optional template usable after reload and in another session.

## Scope and exclusions

This is application integration, not another storage-design task. Reuse the
single private bucket, signed upload, authoritative validation, atomic clinic save,
recorded outcomes and affected-object cleanup already implemented in 02.

Keep one clinic form for create/edit and the existing clinic-deletion interaction.
No temporary bucket, promotion/copy, batch collector, scheduled/manual maintenance
process, new demonstration route, invoice generation or invoice history.

## Dependencies and established decisions

Tasks 02 and 03 are complete and merged. Their final decisions are authoritative:

- [Storage decision](template-storage-decision.md) and
  [operating guide](template-storage-runbook.md): one upload to a fresh UUID path,
  no overwrite, validate those same bytes, then atomically save the association.
- [Task 03](<task 03 - clinic template field and validation.md>): existing optional
  field, chooser/drop, staged intent, actual-byte local validation and rejection
  recovery. Local checks remain advisory; the server validates before publishing.
- Existing private read route verifies the current owner and association and
  streams `private, no-store` bytes. It is not a signed public download URL.
- Cleanup retries only the affected operation/object. Failed or abandoned bytes
  can remain private indefinitely without another attempt of that operation;
  there is no general collection process or idle-cleanup deadline.

Follow [template/saving rules](../../requirements.md#invoice-templates-and-generation),
[S02](../../screens.md#s02--clinics), [milestone sources](readme.md#source-references),
[database rules](../../../supabase/AGENTS.md) and existing continuity policy.
A new migration is not a prerequisite: first use the delivered contracts. If a
concrete acceptance failure requires changing them, document the smallest change
and obtain the required exact-target authorization before hosted application.

## Acceptance criteria

- Enable the real template field in clinic creation/editing. Show the saved
  filename separately from a selected local File. Selection alone never uploads;
  upload starts with Guardar. Same-file selection, discard and Cancel retain the
  behavior already verified in 03.
- Load owned clinic revision and current template metadata. Support optional
  templates on active and inactive clinics and ordinary no-template saves.
- Connect Guardar to the existing begin/upload/validate/commit flow. Verify the
  current session/owner on the server; do not trust browser PDF validation,
  claimed ownership or caller-supplied object paths. Reuse the five-text-field,
  encryption and inclusive 10,000,000-byte rules from 02–03.
- Save clinic fields and template association atomically. Upload, validation or
  commit failure preserves the saved pair and retains entered values for retry.
  Recover uncertain responses through the existing request outcome; retries do
  not create a second clinic or overwrite a concurrent winner. Never label a
  selected/staged file as saved.
- Cancel leaves the saved pair unchanged. Use the existing cancellation path for
  any upload actually started. Replacement/removal use the existing affected-file
  cleanup after commit; cleanup failure reports saved-with-cleanup-pending rather
  than total Save failure. Do not add a stronger cleanup guarantee than 02.
- Preserve existing clinic deletion and its linked-activity constraint. Rejected
  deletion preserves the template; successful deletion retires its association
  and rejects subsequent stale reads. Attempt only safe, owned, affected-object
  cleanup using the existing guard. Document any concurrency/retry retention
  limitation honestly; do not introduce a new cleanup subsystem to hide it.
- Invalidate clinic/template data after successful writes, including cross-tab
  notices, while preserving Activity/Summary invalidation. Invoice integration
  consumes that freshness contract in 06; no PDF engine or preview is added here.
- Keep draft File bytes and upload capabilities in memory within the existing
  session boundary. Never persist them in web storage or reconstruct a File from
  a filename/path. Restore only retained real bytes; request reselection when
  necessary. Sign-out/account change must discard private draft material.
- Other users and anonymous callers cannot read or mutate metadata/bytes.
  Assign/replace/remove persist after reload and another ordinary session.

## Validation

Run the [application checks](readme.md#completion-and-validation) and meaningful
integration tests. Verify production signed-in desktop/mobile create/edit,
Save/Cancel, assign/replace/remove, failure/retry, reload/two sessions, deletion
with/without activity, cross-tab freshness and session change. Reuse the existing
hosted lifecycle checks for trusted validation bypass, boundary size, owner
isolation, uncertain replies, conflicts and cleanup failures; extend only for
new integration risks. Record targeted fixture cleanup and policy limitations.

Use [synthetic sessions](../../supabase.md#local-signed-in-validation), actual
production routes and `chrome-screenshots` against S02/Alexandria. No replacement
catalogue harness. Independent review verifies the delivered application head and
applicable hosted behavior. Database checks apply if database assets change.

## Progress notes

2026-11-27: User assigned implementation under the project workflow. Intake and
initial form integration started, then paused while remaining tasks were
reconciled with final decisions from 02–03. The user accepted the rewritten
definitions on 2026-11-27; task 04 implementation has resumed.
No new migration or hosted configuration has been applied.

This definition supersedes the earlier architecture-neutral planning text. It
keeps the invoice business requirements and reuses the completed infrastructure;
it does not reopen the storage decision or promise general orphan collection.

## Execution context

- Assignment: user authorized task 04 under the project workflow on 2026-11-27.
  The user accepted the reconciled task definitions on 2026-11-27 and authorized
  task 04 execution to resume within those criteria.
- Readiness: dependencies 02 and 03 are merged into updated `develop`;
  branch `feature/clinic-template-persistence`, base
  `d474ae697ecfeea2fc887e70943e05cc823849f6`. Checkout was clean.
- Native implementer/reviewer roles are available in the active session.
  Implementation and independent review run sequentially, with one writer.
- Sources: requirements invoice/saving rules, architecture, S02 and Alexandria,
  `template-storage-decision.md`, `template-storage-runbook.md`, database rules,
  and `docs/supabase.md#local-signed-in-validation`.
- Verified: ordinary implementer/reviewer fixture accounts can authenticate and
  read their active owned synthetic clinics on `lvqbrjybwstvdhaxyxyn`.
  Server template configuration and isolated headless Chrome are available.
  Use ignored fixture settings directly; never publish credentials.
- Relevant implementation: `src/lib/templates/infrastructure.ts` and `server.ts`,
  clinic form/field, list and create/update/delete actions, continuity drafts,
  and signed-in data invalidation. Existing clinic reads omit template/revision
  metadata, and the form's template field remains an interim local integration.
- Constraints: preserve the reviewed single-bucket lifecycle and authoritative
  validation; retain legacy no-template behavior and activity constraints.
  No invoice generation, public deployment, scans, or unrelated changes.
  Synthetic fixture writes/cleanup follow the documented procedure. Any new
  migration or hosted configuration change requires exact-target authorization.
- Validation: lint, typecheck, format:check, build, meaningful focused tests;
  desktop/mobile signed-in checks and independent hosted verification at head.
  Exercise boundary failures, retries, concurrency, two sessions and isolation.
  Database changes additionally require the documented hosted checks.
- Environment: network/Git operations require sandbox escalation; verified GitHub
  authentication and pinned pnpm 11.25.0 work through that mechanism. Node hosted
  requests need system CA trust; keep TLS verification enabled.
- Reconciliation: prior task 02 decisions govern cleanup/retention. The initial
  deletion investigation found that the existing RPC does not return a retired
  template UUID; this does not itself authorize a new ledger, cleanup guarantee
  or migration. Verify integration against the existing policy and disclose limits.
- Open product questions: none. Rewritten definitions accepted; execution resumes
  on the existing assignment branch with the same implementer/reviewer.
- Automatic correction rounds used: 2 of 2, plus one explicitly user-authorized
  additional correction/review. B1, B2 and B3 are fixed and independently verified.
  No open product questions or blockers remain for agent delivery.

2026-11-27: Intake passed and task/index moved to `in_progress`. Implementation,
required checks and independent review remain pending.

## Implementation and initial independent review

[PR #74](https://github.com/manromero/my-clinics/pull/74), base
`d474ae697ecfeea2fc887e70943e05cc823849f6`, implementation/review head
`9c05e4c147d3c5fe26bc4dbc8f8d5f85ee3a80c9`.

Both roles passed lint, typecheck, formatting, 416 tests and production build.
The installed Next.js security advisory remains a separate follow-up; an unchanged
retry passed. Independent hosted and production desktop/mobile checks covered
Save/Cancel, assign/replace/remove, owner isolation, boundary validation, failures,
uncertain replies, conflict safety, reload/two sessions, drafts/session changes,
cross-tab freshness and deletion constraints. Targeted synthetic cleanup passed.
No schema, migration or hosted configuration changes were made. Detailed results,
source/viewport metadata, verified screenshots and limitations are in the PR.

Initial product review: **B1 open**. A saved result with `cleanupPending: true`
disables the form controls; pressing Guardar again creates empty FormData and
returns required-field errors rather than retrying the recorded cleanup. The
reviewer reproduced this in production UI with a changed successful-response flag
and separately verified actual hosted cleanup outage/recovery. Correction round 1
must retry the original operation/snapshot, preserve saved state and avoid another
upload, write or revision, with real form/helper coverage and live verification.
There are no other initial product blockers or scope changes. Previous definition
review findings are resolved and do not consume product correction rounds.

Status remains `in_progress` pending correction and independent re-review. Human
acceptance and manual merge remain pending; agents never merge.

## Correction round 1 and final correction assignment

2026-11-29: Round 1 at `185dacff665f06ab2faab79d5d5c816f18a9bb24` fixes direct
Guardar cleanup retries by retaining the saved attempt. Implementer passed all
required checks, 419 tests and actual production deletion-outage/recovery checks;
independent review passed required checks, 21 affected tests, build and scoped
hosted/browser checks. Three refreshed screenshots are verified in the PR.

Independent re-review remains blocked:

- **B1 open:** Cancel after a lost successful Save can discover a saved/pending
  outcome without changing the retained attempt phase. Guardar then validates
  empty disabled-field FormData and falsely reports missing required values.
- **B2 open:** Back/Forward retains the saved attempt but resets presentation
  state. Controls become editable, and cleanup recovery can announce success
  while silently discarding edits.

Correction round 2 is the final automatic round. Normalize all discovered saved
outcomes and preserve truthful saved/pending presentation across navigation.
Verify real form/helper lost-response → Cancel → retry/recovery and Back/Forward
paths, including no silent discarded edits, duplicate upload/write or revision.
Detailed independent evidence and unchanged-code coverage belong to the PR.
Task remains `in_progress`; no scope expansion or new infrastructure is required.

## Final blocked handoff

2026-11-29: Final implementation and independent review head:
`22559bb81e0c42bd0d259f0236b9f86ff0fdfb7b`, [PR #74](https://github.com/manromero/my-clinics/pull/74).

B1 and B2 are fixed and independently verified. Cancel discovery and Back/Forward
retain saved/pending notice and locks; repeated cleanup failures, lost cleanup
replies and recovery preserve the current template/revision and avoid another
upload/write. Both roles passed lint, typecheck, formatting and production build
on the corrected source. Implementer passed all 423 tests; reviewer independently
passed 25 affected tests. The known Next.js advisory remains separate follow-up.
Ten published screenshots have verified inline PNG attachments; detailed source,
viewport, results and retained review history are in the PR.

**B3 open — misleading feedback and loss of newer retry edits.** After a committed
Save response is lost, the user can edit values and retry. Discovery of the earlier
saved/pending outcome locks the newer values and suppresses their unsaved warning.
After cleanup succeeds, the form closes with success while those edits were never
saved. The reviewer reproduced the complete production flow with a local-only
Storage DELETE outage and verified unchanged stored values/revision/request IDs.
A future authorized correction must distinguish newer unsaved edits from the
committed snapshot throughout recovery and must not discard or label them saved.

Synthetic fixture cleanup passed; no schema, migration or hosted configuration
changes were made. Deployment/physical mobile behavior remain unverified. The
PR is blocked; status stays `in_progress`. Both automatic correction rounds are
used. No further correction is dispatched without user authorization. Human
acceptance and manual merge are pending; this is not a ready delivery.

## User-authorized additional correction

2026-11-29: User explicitly authorized an additional correction and independent
review for B3. Resume on the same branch/PR with the same implementer/reviewer.
Preserve the committed snapshot separately from newer unsaved edits; retain those
edits with truthful feedback throughout discovery, cleanup, cancellation and
navigation. Verify real form/helper and production lost-successful-response →
edit → discovery → failed/lost cleanup → recovery, including Back/Forward and
mobile. Existing B1/B2 behavior must remain correct. No new infrastructure or
product scope. Task stays `in_progress`; the PR stays draft until checks and
independent review pass. This is one explicitly authorized extra round after the
two automatic rounds, not a fresh automatic correction budget.

## Ready for human acceptance

2026-11-29: [PR #74](https://github.com/manromero/my-clinics/pull/74) passed clean
independent implementation review at `86266d723a207cff014213dc00273d89e25b31b6`.
B1, B2 and B3 are fixed and independently verified; no blocking findings remain.
Previous blocked handoffs above are preserved history, superseded by this verdict.

Recovery retains newer values and actual File bytes as an explicitly unsaved draft.
Cleanup never labels that draft saved or silently closes it. A later explicit
Guardar cambios pendientes uses the recovered clinic ID/revision, including after
uncertain creation. Independent production checks verified failed/lost replies,
Back/Forward, stored values, exact newer PDF bytes, request/upload counts, and no
duplicate clinic. Cross-tab sign-out removes private drafts; desktop/mobile visual
review found no blocker. Both review-created clinics and all five affected files
were removed through targeted cleanup; idempotency outcomes remain by policy.

Required lint, typecheck, formatting and production build passed on the reviewed
source. The implementer passed all 427 tests; the reviewer independently passed
29 affected tests across five files and 42 local documentation targets. Earlier
unchanged broader hosted coverage remains applicable. Fourteen published inline
captures have verified image content and source attribution. Detailed commands,
findings, correction history, metadata and practical limits remain in the PR.

Rounds used: two automatic rounds plus one explicitly authorized additional round;
the automatic budget was not reset. Existing Next.js security advisory and the
app-root/parser deployment assumption remain separate disclosed limitations.
Deployed Vercel, physical mobile/network behavior and Google OAuth were not
reverified. No schema, migration or hosted configuration changes were made.

Task and milestone index are `done` for agent delivery. This final tracking-only
change receives separate documentation review; application source is unchanged.
Human approval and manual merge into develop remain pending. Agents do not merge.
