# Task 04 — Task documentation and tracking

Status: `done`

## Objective

Keep durable decisions easy to find and reduce administrative edits.

## Scope

Simplify the [task template](../readme.md#task-structure-and-status), status updates and delivery records. Define when a chat request provides sufficient scope.

## Dependencies

Task 03. Coordinate the new documentation rules with Task 05 routing.

## Acceptance criteria

- Keep objectives, scope, acceptance criteria, relevant edge cases and constraints in the specification. Link to PR and CI evidence instead of copying execution logs.
- Each status has a single authoritative location. Preserve existing task links and distinguish agent delivery from human acceptance.
- Allow a clear, bounded request to proceed without a task file or milestone. Formal documentation and agent count are separate decisions.

## Validation

Trace a planned task, a chat-only fix and a reopened delivery. Verify that scope, current status, review evidence and pending human action remain recoverable.

## Progress notes

[PR #83](https://github.com/manromero/my-clinics/pull/83) records the planned,
chat-only and reopened delivery traces. Independent review of `40d80d8`
found no issues. Formatting, links and whitespace passed. Human approval
and manual merge remain pending.

## Execution context

Ready on `feature/task-documentation-tracking` from `develop` at
`e8cc44baad035c67a853eaee6dff61b9fb75e06f`. Task 03 is integrated.
The [contract](../../development-workflow.md) and shared template require
duplicate status edits and a task file for handoffs. Align the coordinator
and PR instructions where needed. Preserve existing links, review rules,
correction limits and human merge control. Leave risk routing to Task 05.
No product changes or open decisions. Correction rounds used: 0.

Check formatting, links and the three validation traces. Reduced editing
overhead is a hypothesis. Apply the existing tracking rules to this delivery.
