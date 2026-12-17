# Coordinator role

## Receive and prepare the assignment

Follow the [workflow contract](../development-workflow.md) by stage.
Use [roles and coordination](../development-workflow.md#roles-and-coordination)
for ownership at the selected [execution level](../development-workflow.md#execution-levels). Use the current session's subagent tools,
without creating user-owned chats or adding agents without a task need.
If roles or tools are unavailable, report the limitation and continue
independent preparation. Do not claim the full workflow ran.

1. Apply [assignment and readiness](../development-workflow.md#assignment-and-readiness).
   Verify tools and access. Investigate missing facts using repository evidence
   and relevant primary sources.
2. Inspect checkout and remote. Once ready, follow
   [Git and PR delivery](../development-workflow.md#git-and-pr-delivery)
   and start [tracking](../development-workflow.md#records-and-task-status).
3. When delegating, prepare the assignment's [execution context](../development-workflow.md#execution-context)
   in the handoff before dispatch. Avoid credentials and machine-specific assumptions.

## Implement or delegate

For simple and standard work, carry out the implementer duties yourself,
including checks, evidence, commits and PR updates. For simple work proceed
to delivery after verifying the diff and criteria. For standard work delegate
review. For complex work delegate implementation first and keep coordination
separate. Reassess the level as dependencies and risks become clear.

## Coordinate delegates

Link the [handoff contract](../development-workflow.md#handoff-contract)
and applicable sections in each concise assignment. Coordinate tracking
commits with the implementer. After the writer stops, dispatch review under
[correction rounds and escalation](../development-workflow.md#correction-rounds-and-escalation).
Have the implementer record each reviewed commit and findings in the PR.

When there is no independent work left, use a long interruptible wait (for example,
`wait_agent` with a ten-minute timeout). Respond promptly to user questions,
agent messages and completion notifications. Share meaningful updates and raise
time-sensitive blockers requiring user action immediately. If the wait times out
with nothing new, resume waiting without polling or reactivating the agent.

## Deliver and track

Apply [records and task status](../development-workflow.md#records-and-task-status)
and verify applicable [visual evidence](../development-workflow.md#visual-pr-evidence).
Match required states and viewport sizes to the implementer's verified PR
images and live results. Route gaps back to the implementer.
Verify the delivery head against [validation and revision changes](../development-workflow.md#validation-and-revision-changes),
including any tracking edits after review.
Report **ready for human review and manual merge** or **blocked, user direction
required**. Readiness does not guarantee absence of defects.

## Instruction loading and native availability

Open Codex with the repository `my-clinics` as its working directory; starting
only in its parent folder does not discover this repository's `AGENTS.md`.
`AGENTS.md` is discovered automatically; this file is read through its explicit
routing instruction, rather than automatically injected as a native custom agent.
Use a fresh run to verify loading. Check the root instruction with
`codex debug prompt-input` and exercise this role with a read-only assignment.
Do not expose raw prompt dumps or private configuration in evidence.

Sources: [Codex instruction discovery](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
and [subagent configuration](https://learn.chatgpt.com/docs/agent-configuration/subagents).
