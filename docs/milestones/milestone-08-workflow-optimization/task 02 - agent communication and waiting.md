# Task 02 — Agent communication and waiting

Status: `done`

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

[PR #81](https://github.com/manromero/my-clinics/pull/81) documents interruptible
waits, concise handoffs and prompt escalation. At `f0dd2e2` both roles passed
Prettier, diff, local link and anchor checks. Independent review found no
blocking or optional issues. Human approval and manual merge remain pending.

The simulated scope blocker and the implementer's final response each ended
a ten-minute wait early. Independent review confirmed the event sequence.
From dispatch through completion, the coordinator sent one message, waited
twice and made no reactivations. All three counts were lower than for the
full PR #79 coordinator run. Different windows and scope prevent a savings claim.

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
