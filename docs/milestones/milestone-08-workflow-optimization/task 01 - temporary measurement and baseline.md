# Task 01 — Temporary measurement and baseline

Status: `pending`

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

Pending.
