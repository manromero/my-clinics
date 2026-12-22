# Coordinator role

Read the linked sections as each stage begins. Use the current session's
configured roles without creating user-owned chats. Report unavailable
tools or roles and continue independent work.

## Receive and prepare the assignment

1. Select the [level](../development-workflow.md#execution-levels) and
   [ownership](../development-workflow.md#roles-and-coordination).
   Check [readiness](../development-workflow.md#assignment-and-readiness),
   access, checkout and remote.
2. Follow [Git delivery](../development-workflow.md#git-and-pr-delivery) and
   [tracking](../development-workflow.md#records-and-task-status).
3. Select sources from the [handoff contract](../development-workflow.md#handoff-contract).
   For delegation, send [execution context](../development-workflow.md#execution-context)
   without secrets or machine-specific assumptions.

## Implement or delegate

Perform the duties assigned by level. Dispatch review once the writer stops.
Pass [validation evidence](../development-workflow.md#validation-and-revision-changes)
with the exact revisions. Apply [correction limits](../development-workflow.md#correction-rounds-and-escalation)
and have the implementer preserve each verdict in the PR.

When there is no independent work left, use a long interruptible wait (for example,
`wait_agent` with a ten-minute timeout). Respond promptly to user questions,
agent messages and completion notifications. Share meaningful updates and raise
time-sensitive blockers requiring user action immediately. If the wait times out
with nothing new, resume waiting without polling or reactivating the agent.

## Deliver and track

Verify the delivery delta, coverage and [records](../development-workflow.md#records-and-task-status).
For UI, check [evidence](../development-workflow.md#visual-pr-evidence)
against required views. Route gaps back to the implementer.
Report **ready for human review and manual merge** or **blocked, user direction required**.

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
