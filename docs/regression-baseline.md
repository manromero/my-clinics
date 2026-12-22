# Regression baseline

Use this map before changing a feature boundary. Compare the same synthetic
inputs on the starting revision and the candidate. Record the revision,
commands, results, unexpected differences and untested paths in the PR.
The [accepted examples](requirements.md#accepted-examples) define the outcomes.

## Local checks without credentials

Use Node 24 and pnpm 11.25.0 at the repository root with frozen dependencies.
No Supabase project or environment file is needed for these tests.

```powershell
pnpm db:test-tooling
pnpm test
```

For full application validation, `pnpm check:app` includes the Vitest run.
To isolate one journey, pass its filename to `pnpm test`, for example
`pnpm test clinic-save.test.tsx`. File stems below refer to colocated
`*.test.ts(x)` files under `src`. The SQL column identifies related assertions
in [supabase/tests](../supabase/tests/) by file prefix. It does not imply
that SQL uses the identical amounts or that a hosted check ran.

| Journey and expected result                                                                                                          | Local evidence and boundary                                                                                                                                                                                                                           | Hosted SQL                                  | Historical live evidence                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign in, refresh, sign out, switch owner during a request                                                                            | `auth-flow` uses controlled HTTP for PKCE, token rotation and sign-out retry. `authorized-access` checks entry points across Clinics and Activity. `session-fence` and `signed-in-history-guard` reject old sessions and late results.                | 20, 30, 50 cover owner isolation, not OAuth | [Provider](https://github.com/manromero/my-clinics/pull/48), [account changes](https://github.com/manromero/my-clinics/pull/57)                   |
| Create, list, rename, deactivate and delete a clinic only when it has no activity                                                    | `clinic-save` follows both forms through real save actions with a lost commit response and one retry. `list-clinics` checks mapped reads and errors. `delete-clinic` checks exact IDs and rejected deletes.                                           | 10, 20, 40, 50                              | [Deletion and history](https://github.com/manromero/my-clinics/pull/58), [atomic saves](https://github.com/manromero/my-clinics/pull/74)          |
| Replace a PDF, cancel or recover without losing a newer draft                                                                        | `clinic-template-recovery` exercises real files with controlled uploads and action responses. `template-actions`, `template-save` and `infrastructure` cover validation, retry and cleanup.                                                           | 50 plus private Storage checks              | [Replacement and recovery](https://github.com/manromero/my-clinics/pull/74)                                                                       |
| Price 10 at 20% earns 2. A new 25% entry earns 2.50. Direct 3 keeps price 10. Inactive clinics retain history and block new entries. | `activity-entry` checks previews. `saved-activity-results` edits at the stored rate. `write-activity` checks RPC arguments. `read-monthly-activity` includes inactive history. Verify the complete rate change and eligibility live.                  | 30                                          | [Activity](https://github.com/manromero/my-clinics/pull/57), [Summary](https://github.com/manromero/my-clinics/pull/60)                           |
| Two same-day rows remain distinct. Edit, move or delete one and refresh both periods.                                                | `saved-activity-results` checks pending save, retained values, cancellation, failure and retry with adjacent large IDs. `write-activity` covers writes. `read-activity` checks capped pages and account changes. Refreshed totals require a new read. | 30                                          | [Edits and deletion](https://github.com/manromero/my-clinics/pull/57), [navigation after writes](https://github.com/manromero/my-clinics/pull/60) |
| Prices 100 and −10 total 90 across two rows. Gross 20 becomes 18 at 20% or 10 with direct −10. The latter row nets −8.50.            | `activity-entry` checks individual earnings. `read-monthly-activity` combines saved groups. `saved-activity-results` checks the negative badge in table and card markup. Check contrast and placement live.                                           | 30                                          | [Signed amounts and totals](https://github.com/manromero/my-clinics/pull/60)                                                                      |
| Invoice 16 or 0016 keeps its digits and downloads as `0016 Clínica Ejemplo.pdf`. Gross 100 gives 15/85. Gross 0.10 gives 0.02/0.08.  | `invoice.test.ts` checks strings and fixed withholding. `fill-invoice-pdf` inspects flattened output. `invoice-form` controls generation and renderer responses, pending downloads and retry.                                                         | No invoice persistence                      | [Both downloads](https://github.com/manromero/my-clinics/pull/76)                                                                                 |
| Back, Forward and return from background                                                                                             | `signed-in-shell` checks filters. `signed-in-history-guard` simulates history, visibility, delayed checks, offline recovery and cross-tab sign-out.                                                                                                   | None for browser history                    | [Summary refresh](https://github.com/manromero/my-clinics/pull/60), [draft recovery](https://github.com/manromero/my-clinics/pull/74)             |

### Runtime and negative controls

Run `node --test --test-name-pattern="Node loads" scripts/clinic-database-validation.test.mjs`
for just the import. A fresh process with an empty environment imports
`infrastructure.ts` under `--conditions=react-server`. Node must load
`pdf-validation.ts` and `pdf-contract.ts` without a bundler. An extensionless
contract import fails with `ERR_MODULE_NOT_FOUND`. No client or validation
project is created.

To check sensitivity in a disposable working copy, run
`pnpm test saved-activity-results.test.tsx`. In `src/lib/activity/activity-entry.ts` temporarily
substitute the current clinic percentage for the stored row percentage on
same-clinic edits. The edit test must fail because 10 now previews 2.50
instead of 2. Undo only that substitution and repeat for a pass.

## Browser decision and remaining checks

Keep Vitest and Testing Library for deterministic form journeys and controlled
response order. The existing [launcher](../scripts/agent-validation.mjs)
verifies a role account and clinic, then opens an isolated Chrome session
with a loopback DevTools endpoint. Playwright would add useful navigation,
download and multi-page assertions. It would still need that provisioning,
authorized writes and reliable cleanup. There is no credential-free signed-in
fixture server or Playwright runner in this project. Defer the extra dependency
and browser installation until repeatable browser fixtures are available.
jsdom cannot verify Next.js navigation, native focus, actual downloads or
cross-device persistence.

Historical PRs above describe earlier revisions. Treat the following as
unverified on a new revision until repeated. Use only separately authorized
synthetic targets. Follow [signed-in validation](supabase.md#local-signed-in-validation)
for the build, launcher, account and cleanup. The password launcher bypasses
Google. Verify [Google OAuth](supabase.md#google-oauth-for-hosted-development)
separately with a test identity, including cancellation, retry, reload and
sign-out. Only the [disposable validation procedure](supabase.md#4a-disposable-hosted-validation-and-generated-types)
runs `pnpm db:validate` for SQL, grants and Storage. It creates and deletes
hosted projects and requires separate authorization.

### Synthetic browser walkthrough

Use a unique clinic name and an unused pair of adjacent months. Record created
IDs. Check after reload and from a second session for the same owner. Repeat
layout-sensitive steps at desktop and mobile widths.

1. Open Activity, filter by month, start a new draft and return via Back/Forward.
   Verify the URL, draft and focus. Delay a session check, sign out in another
   tab of the same context and release it. Back must not reveal private data.
   On an authorized switch to a different owner, check old drafts and pending
   results stay hidden. Separate browser contexts alone test isolation, not a
   switch within a context. Sign back in as the original owner.
2. Create an active clinic at 20%, cancel a rename and check reload. Save
   price 10, then set the default to 25% and repeat on the same day. Expect
   2 and 2.50. Enter another price 10 with direct earnings 3. Check all three
   prices and gross 7.50. Deactivate the clinic. History stays visible, new
   entries and clinic deletion are blocked. Reactivate it, restore 20% and
   verify the saved amounts are unchanged. Remove the three marked rows.
3. In the first empty month, enter 100 and −10 on the same day. Check the
   badge and totals in the table, cards and Summary with the clinic filter.
   Expect price 90, gross 18, net 15.30 and two rows. Edit the expense to
   direct −10 for gross 10 and net 8.50 overall. Move it to the next month.
   Check the source now contains only 100/20/17 and the destination only
   −10/−10/−8.50. Cancel deletion, then confirm and verify zero destination
   rows. Revisit Summary via history and reload.
4. Save a valid synthetic template. Cancel a replacement, then interrupt an
   upload before it reaches Storage. Check the original from a second session,
   retry once and confirm only the new PDF is current. For synthetic files,
   set `INVOICE_PDF_ARTIFACT_DIR` to an empty temporary directory for
   `pnpm test fill-invoice-pdf.test.ts`, then unset it. Use `template.pdf` and
   `fallback-template.pdf`.
5. In Facturas check a missing template, then use the saved one with the two
   invoice examples above and a valid date. Block the template request in
   DevTools, verify both actions stay disabled, unblock and retry. Open both
   downloads and compare names, flattened fields and amounts with the preview.
   Repeat with an inactive clinic.
6. Even after failure, remove only the marked rows, template and empty test
   clinic through the owner UI. Confirm absence after reload, discard generated
   files and close the isolated sessions. Preserve existing fixtures.

## Regression cases added after Task 02

Run `pnpm test invoice-form.test.tsx clinic-save.test.tsx clinic-template-field.test.tsx list-clinics.test.ts`
for the Task 03 and 04 regressions. These tests use controlled responses locally.

- **Repeated invoice inputs** — In the `invoice-form` harness complete A
  (clinic 1, same template revision, 0016, 26/11/2026, 0.10) with bytes [1].
  Change the number to 17 (B), hold its fill promise, then restore 0016 and
  hold the second A. Check immediately for an empty preview and both actions
  disabled. Matching input keys must never expose [1]. Release B with
  success and separately with failure. Neither may affect A. Resolve A with
  [3] and compare both downloads to that preview. Repeat with A failing and
  retry. Keep both of these [Task 03](<milestones/milestone-09-architecture-refactoring-maintainability/task 03 - invoice and template fixes.md>)
  cases in the regression suite.
- **Rejected replacement** — Start `ClinicForm` with `original.pdf`, rename
  the clinic and select a corrupt `bad.pdf` containing plain text. Wait for
  rejection. The saved name must leave “Descartar archivo rechazado” visible. Dismissal
  must retain the rename and original template. Guardar must send `keep`
  without uploading or removing a file. Repeat after staging a valid file
  or removal. Dismissal must restore that choice. Check cancel and reselection.
- **Capped reads** — In the `list-clinics` HTTP fixture return five owned
  clinics with consecutive decimal IDs starting at 9007199254740992.
  Make the last inactive. Link rows 2, 4 and 5 to distinct template UUIDs
  and return filenames in reverse order. Cap only one of `clinics`,
  `clinic_templates` and `template_save_requests` at two per response in
  each run. Honor requested ranges or cursors. A single read can lose clinics,
  hide a link or fail to find a filename. Expect all five once in ID order
  in Clínicas and Facturas, with the last template correctly named. A later
  page error, repeated cursor or missing linked name must give a recoverable
  load failure. Retry with complete responses. The [Task 04](<milestones/milestone-09-architecture-refactoring-maintainability/task 04 - clinic and template pagination.md>)
  suite also caps all three reads together and crosses metadata batches
  with 105 clinics. Never change a hosted cap.
