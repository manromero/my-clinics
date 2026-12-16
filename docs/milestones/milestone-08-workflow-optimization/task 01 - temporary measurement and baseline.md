# Task 01 — Temporary measurement and baseline

Status: `done`

## Objective

Establish a reproducible baseline for comparing workflow changes.

## Scope

Build a temporary local tool that reads only selected MyClinics session records after a run. Keep reports local and track which experimental files must be removed in Task 09.

## Dependencies

Access to local records or synthetic samples. No prior milestone task.

## Acceptance criteria

- Report input, cached input, uncached input and output tokens by role and in total, elapsed time, agent count, tool calls, messages, waits and reactivations. Treat cache hits separately from cost.
- Count each session once, handle cumulative counters and flag missing data. Exclude unrelated sessions, conversation text, credentials and raw logs from reports. Send nothing externally.
- Record a pre-change baseline with workflow revision, task scope and known limitations. Include the quality indicators in the [evaluation plan](readme.md#evaluation-plan).

## Validation

Check totals against a manually counted sample with repeated counters and a child session. Test missing fields. Use PR #79 if available and label its catalogue extension.

## Progress notes

[PR #80](https://github.com/manromero/my-clinics/pull/80) adds the
[temporary measurement guide and Task 09 inventory](measurement.md).
The implementer and independent reviewer verified the local PR #79 baseline
including the catalogue extension. Timing includes human pauses. Selection
relies on metadata and Git history, and later regressions remain unknown.

At `75eb1d1` both roles passed `node --test scripts/workflow-baseline.test.mjs`,
`pnpm lint`, `pnpm format:check`, `git diff --check` and link and anchor checks.
Independent recounts matched. No blocking or optional findings. Human approval
and manual merge remain pending.

## Execution context

Ready on `feature/temporary-workflow-baseline` from updated `develop` at
`23c68aaea5aa0ccaa226266be3b13ef1cf7d19b2`. Follow the [current contract](../../development-workflow.md)
and [evaluation plan](readme.md#evaluation-plan). No workflow changes, application,
UI or database work. No open questions. Correction rounds used: 0.

The [PR #79 task](../milestone-05-monthly-summary/task%2003%20-%20align%20activity%20and%20summary%20measures.md)
records the catalogue extension and branch exception. Local metadata confirms
a coordinator and two linked roles. Bound the sample to the assignment including
the extension, excluding subsequent activity. Verify counter handling and missing
fields with synthetic tests. Keep measurements and session selectors local.
Check formatting, links, tooling and the local baseline without publishing reports.
