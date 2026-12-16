# Task 02 — Agent communication and waiting

Status: `in_progress`

## Objective

Reduce coordinator activity while delegated work is running.

## Scope

Adjust [coordination guidance](../../agents/coordinator.md) for longer interruptible waits, completion notifications and concise handoffs.

## Dependencies

Task 01 baseline.

## Acceptance criteria

- Agents report completion, blockers and decisions that affect scope. Routine acknowledgements and polling have no required cadence.
- User questions, meaningful updates and time-sensitive blockers still reach the user promptly. Preserve agent reuse during corrections.

## Validation

Observe a delegated run and check that completion and a simulated blocker both interrupt waiting. Compare messages, waits and reactivations with the baseline.

## Progress notes

## Execution context

Ready on `feature/agent-communication-waits` from updated `develop` at
`638352edd076e20707b332aec03e9a1e105d8f2e`. Task 01 is integrated and the
local PR #79 baseline is available. Preserve the [workflow contract](../../development-workflow.md)
and role boundaries. Only coordinator guidance and tracking change. No application,
database or visual checks apply. No open questions. Correction rounds used: 0.

Observe a labelled simulated blocker and completion in separate interruptible
waits. Compare the delegated sample privately using the [measurement definitions](measurement.md).
The catalogue extension and different scope limit comparison. Fewer routine
messages are a hypothesis. Check formatting, links and consistency.
