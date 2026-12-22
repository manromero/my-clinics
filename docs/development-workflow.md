# Development workflow contract

Use the section for the current decision. [Workflow history](milestones/milestone-00-development-workflow/workflow-history.md)
is background for investigating earlier decisions.

## Assignment and readiness

A request to implement an identified task or bounded chat change authorizes
implementation, checks, branch publication, a PR to `develop`, applicable
review and [bounded corrections](#correction-rounds-and-escalation). Respect
tool permissions, authentication and explicit limits.

Confirm objective, scope, exclusions, constraints, edge cases, dependencies,
product decisions, references, verifiable criteria and checks. Use an existing
specification or the approved chat and linked sources. Create a
[task](milestones/readme.md#task-structure-and-status) for planned milestone
work or on request. Select [sources by scope](#handoff-contract).

Investigate technical questions. Ask the user about unresolved product or scope
decisions. Record blocked intake and the needed decision in the assignment
before branching or dispatch. Continue independent work.

Before delegating signed-in checks, verify the synthetic target, fixture
accounts and controllable local browser using the
[session procedure](supabase.md#local-signed-in-validation). Validate Google
OAuth separately when in scope.

## Execution levels

Respect explicit user direction. Otherwise choose the smallest team covering
the highest risk, regardless of task format. State the level and reason.

- **Complex** — Primary coordinates a dedicated implementer and a separate
  reviewer for financial calculations, authorization, private storage recovery,
  hard-to-reverse data changes or tightly coupled work across systems.
- **Simple** — Primary works alone for local, low-impact, reversible changes
  without consequential dependencies, such as a typo. Check the diff,
  criteria and applicable validations, then deliver directly.
- **Standard** — Primary implements and assigns one independent reviewer
  for remaining work, including isolated behavior bugs, reversible shared
  forms with known callers and small changes requiring independent review.

If risk grows, pause affected edits and update the [context](#execution-context).
Preserve the branch, uncommitted work, decisions, PR, checks and correction count.
Add a reviewer at standard. At complex, transfer writing to a dedicated
implementer and identify pending edits. Review the whole change, including
earlier work. A label fix that alters earnings calculations becomes complex.
Escalate without waiting for permission except for unresolved scope or product
decisions. Respect delegation limits and disclose any review gap.

## Roles and coordination

The primary [coordinator](agents/coordinator.md) owns readiness, branch,
context, delegation, round count, tracking and delivery. The user decides
scope, product behavior, unresolved review disagreements, acceptance and
manual merge. Agents never merge. Preserve the session's model, reasoning,
permissions and tools. Never disable verification, bypass approvals or change
user-wide settings.

Combine duties where assigned. Use sequential handoffs and one writer.
Only the implementer changes application code, runs implementation checks
and publishes the PR. Reviewers independently verify the work. Never count
self-review as independent. Each role runs its own assigned live checks.
Reviewers use fresh sessions for risky interactions and coverage gaps.
Resolve recoverable failures and request only access the user must grant.

Start fresh [implementer](../.codex/agents/implementer.toml) and
[reviewer](../.codex/agents/reviewer.toml) roles as needed per task.
Verify native loading, obtain agreement for any explicit-instruction fallback
and disclose limitations. Role boundaries do not enforce sandbox isolation.
Reuse assigned delegates for corrections and re-review within the task.

## Execution context

Link the task or summarize the approved request, criteria, constraints,
edge cases and decisions. Include readiness, workspace, branch, base, relevant
files, facts with sources, hypotheses, open questions, required checks, expected
output and correction count (initially zero). Reuse this handoff for review.
Keep it out of the task specification.

## Git and PR delivery

Follow the [Git workflow](git-workflow.md#feature-delivery) for branch setup
and publication. Use an isolated worktree if existing work prevents a clean
assignment. Preserve unrelated work. Never reset or stash unrelated work
without authorization. Delegates must never switch or reset
branches, stash work or change repository settings.

The implementer owns commits for assigned work and PR creation and updates
via `github-pr`. Use a draft for blocked work. Follow
[records and task status](#records-and-task-status) for PR contents.

Do not force-push, alter branch protections, change repository merge settings, or
perform release operations as part of an ordinary assignment. Route such needs
to the user. Merge strategy and branch protections remain separate decisions.

## Handoff contract

Start with [root rules](../AGENTS.md), the assignment and [context](#execution-context).
Send section links and changes since the last handoff. Omit unrelated history
and already loaded text. Expand context when new risks or missing evidence
require it.

- Both delegates apply [ownership](#roles-and-coordination),
  [Git restrictions](#git-and-pr-delivery), [validation](#validation-and-revision-changes),
  [findings](#findings-and-validation) and [correction limits](#correction-rounds-and-escalation).
  Never spawn agents. In read-only exercises report decisions without editing,
  publishing or counting simulations as executed checks.
- For workflow work select affected policies. For product behavior use relevant
  [requirements](requirements.md). For application changes follow
  [architecture](architecture.md) and root Next.js and database rules.
  Include the [session procedure](supabase.md#local-signed-in-validation)
  for signed-in checks and [design references](screens.md#visual-design-references)
  and [visual evidence](#visual-pr-evidence) for UI.
- Implementers return the PR, exact base/head, files, behavior, criteria,
  checks, evidence and limitations. Reviewers receive these with the assignment
  and return an [independent review](#review-and-evidence) at that base/head
  with coverage, checks, evidence, findings, verification steps and verdict.
- Report blockers and scope decisions promptly with evidence and any concrete
  question. Continue independent work. The final response signals completion.
  No routine acknowledgements, separate notifications or scheduled reports.

## Validation and revision changes

The implementer covers [project](../AGENTS.md#validation) and task checks.
Before running each deterministic check, inspect the available local or CI
evidence. The implementer, reviewer and coordinator share a verified pass
when **all** conditions hold:

- A trustworthy result identifies the command, scope, tested revision,
  outcome and relevant output or run link. Record material inputs and
  environment without secrets. Honor any explicit CI or fresh-run requirement.
- Compare tested and candidate inputs, including the base, full delta,
  uncommitted and generated files, dependencies, configuration and data.
  No difference can affect this check.
- Runtime, tool versions, environment and external state still apply.

Cite the original run and explain applicability across revisions. Run only
missing, affected or uncertain checks. A successful suite covers its executed
steps. A green job alone cannot establish that a step ran. Stale, skipped,
failed or unavailable required validation leaves delivery blocked until
covered, even at the same commit. Preserve [independent review](#review-and-evidence)
and all assigned live checks.

The coordinator verifies coverage at the delivery head. Compare the full
delta since review. For **only** task status or PR link edits, verify that
diff, formatting, links and consistency with the PR and review. Record both
heads. For any other change, including criteria, code, configuration or
instructions, reassess risk, validate affected checks and obtain renewed
independent review of affected changes and behavior at the new head for
standard and complex work.

## Review and evidence

The reviewer inspects the diff in context and independently tests relevant
behavior, edge cases and potential regressions. For policy changes, exercise
representative decisions. Report observations separately from reused results.
Passing checks never replace this work. Address all perspectives:

- Code: correctness, regressions, project conventions, maintainability, and
  relevant automated checks.
- Functionality: acceptance criteria, interactions, and applicable boundary,
  loading, empty, and error cases.
- Visual quality: apply [visual PR evidence](#visual-pr-evidence) for UI changes.
  Otherwise explain why visual review does not apply.

### Visual PR evidence

Identify affected screens, states and viewport risks before capture. Combine
applicable rows and honor explicit task, design and live validation requirements.
Compare the running result with Alexandria and applicable Stitch references.

| Change                | Implementer checks and PR evidence                                                                                                                                                     |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No visual impact      | Explain why. No captures required.                                                                                                                                                     |
| Copy only             | Verify wording in context. If wrapping, truncation or hierarchy could change, apply the layout or responsive row. Otherwise record the check without a capture.                        |
| Local style or layout | Inspect and capture the affected region in one representative state and viewport. Include nearby content that could shift.                                                             |
| Shared component      | Exercise the live catalogue and affected consumer contexts. Capture changed variants and states, including a representative integration where surrounding layout adds risk.            |
| Responsive screen     | Inspect and capture affected states at measured desktop and mobile widths. Cover distinct breakpoint behavior and check transitions near changed breakpoints.                          |
| Critical interaction  | Exercise the flow live, including relevant keyboard, focus, pending, failure and recovery paths. Record actions and outcomes. Capture the visually affected states at each risky size. |

The implementer publishes one current set via `github-pr`. Reuse a capture
across criteria when it shows the same state and viewport. Map each required
view to a verified inline image and record live results separately. Use
`chrome-screenshots` for attribution and inspection. For signed-in checks
follow the [session procedure](supabase.md#local-signed-in-validation).
Use synthetic data, exclude personal information and secrets from images and
metadata, and verify cleanup of task-created fixtures.

An assigned reviewer inspects the published images against the criteria and
references, checks coverage and independently exercises risky interactions
and gaps. Capture locally when needed to investigate. Report missing views
to the implementer through the coordinator without publishing a second set.
For example, desktop validation and mobile success leave a changed mobile
error state unverified. Exercise it at mobile width and add only the missing
view if the rest remains valid.

Record limitations explicitly. The coordinator verifies coverage, attribution,
retrieval and cleanup before delivery. Missing required evidence blocks readiness.

### Findings and validation

Each finding has an identifier, classification, file/line or screen location,
concrete problem, impact, supporting evidence, and a way to verify correction.
Use these classifications independently of any priority label:

- **Blocking:** an acceptance-criteria failure, defect, regression, or missing
  required validation that prevents supported acceptance.
- **Optional:** an improvement that is unnecessary for the agreed scope. Record
  it separately and collect it for the final PR handoff. Do not pause the workflow,
  request an intermediate decision, implement it, or consume a correction round
  for an optional suggestion. The user considers these suggestions during their
  PR review and may approve follow-up work as a separate scope decision.

Each blocker is recorded as open, fixed and verified, or explicitly resolved by a
user decision. A user changing a requirement must be recorded as a scope decision,
not as evidence that a failed check passed. Disputed blockers remain open until
resolved; present both positions and evidence to the user without repeated debate.

Apply [validation and revision changes](#validation-and-revision-changes).
Report infrastructure problems distinctly
from application failures and continue only independent work. Do not invent test
results or add unrelated changes to make checks pass. Tests should verify useful
behavior or risk, rather than mirror the implementation.

## Correction rounds and escalation

For reviewed work, allow **two automatic correction rounds after initial
review**. The coordinator batches blockers with the current head, round
number and expected verification. The implementer returns fixes, responses,
checks and new head. The reviewer rechecks each blocker and affected behavior.
Each batch plus re-review consumes one round. New findings never reset the
count. Stop at a clean review or after round two. Further corrections require
user direction.

Escalate unresolved product or scope decisions, blocking disagreements and
permissions or infrastructure needing user action immediately. If blockers
remain at the limit, deliver a blocked draft. Include the current state, PR,
evidence, attempted fixes, impact and specific question.

## Records and task status

Keep one authoritative agent status.

- **Planned task.** Set the [task status line](milestones/readme.md#task-structure-and-status)
  to `in_progress` on the feature branch at start. Commit it with the first
  substantive change. Record approved scope changes in the specification.
  Add the verified PR link once with the next correction or the final status.
  Leave indexes unchanged for status edits.
- **Chat-only.** Track in chat until PR creation, then use one `in_progress`
  status in the PR body with the approved scope, criteria, edge cases,
  constraints and decisions needed to resume.

Batch administrative edits with the next substantive update. If work pauses,
publish the current status, PR link and blocker so another session can resume.
Preserve PR history and group results per review or correction. Record
implementation, criteria, tested and reviewed revisions, checks, evidence,
findings, responses and round count. Link runs instead of copying logs.
Before a PR exists use the handoff for blockers.

Set `done` only after required validation and applicable review pass without
blockers. For planned work use one final tracking update in the same PR,
[verify it](#validation-and-revision-changes) and report the delivery head.
For documentation accepted directly without a PR, record acceptance in the
task or chat. GitHub tracks human acceptance and manual merge separately.
No post-merge edit or monitoring is required.

For reopened work restore `in_progress` in the same place. Record changed scope
or blockers, preserve prior evidence and correction count, reassess risk and
repeat affected checks and required review. Link any follow-up PR to its
predecessor and track on the new branch or chat-only PR.

Report outcome, PR, checked or reviewed head, criteria, evidence, review
verdict or exemption, correction count, optional suggestions, limitations
and pending user decisions, human acceptance and manual merge.
