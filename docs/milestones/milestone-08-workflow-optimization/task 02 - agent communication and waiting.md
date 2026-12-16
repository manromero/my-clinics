# Task 02 — Agent communication and waiting

Status: `pending`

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

Pending.
