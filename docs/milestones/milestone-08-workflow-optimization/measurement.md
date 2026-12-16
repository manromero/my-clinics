# Temporary workflow measurement

Use after a run for [Milestone 08](readme.md) only. Run from the original
MyClinics checkout with local Node.js. No network, hooks, application changes,
package scripts or CI setup are needed.

1. Create the ignored directory `coverage/workflow/`. Check that it is local
   and private. Use a new lowercase alphanumeric name per run. Keep this
   directory out of published coverage artifacts and back it up privately if
   clearing coverage before Task 09.
2. In that directory create `sample.json` (UTF-8 without BOM). Substitute
   explicit local Codex JSONL files, coordinator first, and inclusive UTC
   boundaries from its task start and delivery completion. Include only direct
   children assigned to the task. Use full chronological records from thread
   creation so prior cumulative usage can be subtracted. Do not select a
   window containing unrelated work or cut through a turn.

   ```json
   {
     "files": ["coordinator.jsonl", "implementer.jsonl", "reviewer.jsonl"],
     "from": "2026-01-01T10:00:00Z",
     "through": "2026-01-01T11:00:00Z"
   }
   ```

3. Run `node scripts/workflow-baseline.mjs sample`. Paths resolve from the
   checkout. The command creates `sample.report.json` once. It rejects a
   different workspace, unrelated parentage, unsupported roles, malformed
   JSON or empty window. Check warnings locally. Compare selected roles with
   actual dispatches because omitted files cannot be detected automatically.
4. Keep a private companion note with the workflow revision, model per role,
   scope and extensions, complexity, review findings, correction rounds, later
   regressions, user interventions and confounders. Mark unknowns explicitly.
   The PR #79 baseline uses the name `pr79` and includes the catalogue extension.
   Never share records, selectors, reports or notes in chat, Git or PRs.

## Reading the report

Thread IDs deduplicate repeated selections. Input includes cached input.
Uncached input is their difference. No cost is inferred. Each token counter
uses the final cumulative value minus the last value before the window, or
zero before a fresh session. Missing or decreasing counters produce warnings
and null values, propagated to totals. Silent log truncation cannot be detected.
Elapsed milliseconds span first through last selected events per role and
overall, including pauses and overlapping activity only once.

Calls count response items for function, custom and web search calls.
Messages count assistant messages and outgoing send_message calls, excluding
incoming copies. Waits count wait_agent calls. Reactivations count followup_task
and resume_agent requests. These are attempts, including failed calls. Calls
nested inside scripts are invisible. Missing tool names limit classification.

Run `node --test scripts/workflow-baseline.test.mjs` with synthetic fixtures.
The manual sample adds input 100 and 30, cached 50 and 20, and output 10 and 7.
It therefore expects uncached input 60 and four seconds overall.

## Task 09 inventory

Remove this guide, `scripts/workflow-baseline.mjs`,
`scripts/workflow-baseline.test.mjs` and only experiment-owned selections,
reports, model records and notes under `coverage/workflow/` and private backups.
Preserve original session records and unrelated coverage. No new ignore rules,
dependencies or background processes were added.
