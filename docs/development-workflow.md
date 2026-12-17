# Development workflow contract

This contract defines everyday assignment, implementation, independent review,
correction and delivery rules. Accepted decisions, setup observations and the
representative exercise are preserved in the
[workflow history](milestones/milestone-00-development-workflow/workflow-history.md).

## Assignment and readiness

A user request to implement an identified task or a bounded change in chat
authorizes implementation, checks, branch publication, a PR targeting `develop`,
applicable review, and [bounded corrections](#correction-rounds-and-escalation) within the validated scope. Tool approval
and authentication requirements still apply.

Use an existing specification when applicable. Otherwise chat and linked
sources suffice without a task file or milestone. For either path the
primary agent verifies the following before implementation:

- The objective, included behavior, exclusions, relevant edge cases and constraints.
- Verifiable acceptance criteria and expected validation.
- Dependencies and resolved product decisions.
- Applicable requirements, architecture, screen, and design references.

Create a [task specification](milestones/readme.md#task-structure-and-status)
for planned milestone work or when the user requests one. Documentation
format does not determine agent count or waive required review. Follow
[roles and coordination](#roles-and-coordination) for both paths.

Select sources using the [handoff contract](#handoff-contract).
Missing information that changes product behavior or scope returns to the user.
Continue independent work
while awaiting a decision, without implementing the undecided behavior.

For work that requires signed-in browser checks, verify the synthetic target,
fixture accounts and controllable local browser before handing off implementation
or review. Use the [agent session procedure](supabase.md#local-signed-in-validation).
Validate Google OAuth separately when it is part of the assigned behavior.

## Execution levels

Answer informational questions directly. For implementation, follow explicit
user instructions on scope, team, review and publication. Otherwise choose the
smallest team justified by impact, reversibility and dependencies, whether
the request comes from chat or a planned task. Use the highest applicable
risk and state the level and reason in the conversation or handoff.

- **Complex** — The primary agent coordinates a dedicated implementer and
  a separate independent reviewer. Use for sensitive boundaries such as
  financial calculations, authorization or private storage recovery, hard-to-reverse
  data changes, or tightly coupled changes across systems.
- **Simple** — The primary agent coordinates and implements alone when the
  change is local, low impact, easily reversed and has no consequential
  dependencies. Examples include a copy edit or a planned typo fix. Check
  the diff and criteria, run applicable checks and deliver the PR directly.
  No independent review or extra tracking document is needed.
- **Standard** — For remaining changes the primary agent coordinates and
  implements with one independent reviewer. Examples include an isolated
  behavior bug reported in chat and a shared form with known consumers
  and reversible validation changes. Use this level for a small change
  when the user requests independent review.

Reassess before continuing if risk increases. Pause affected edits, preserve
the branch, work in progress, decisions, checks, PR and correction count.
Update the handoff with the new risk and outstanding verification. Add a
reviewer for standard work. For complex work transfer writing to a dedicated
implementer, identifying any uncommitted changes. Have the independent
reviewer cover the complete change, including earlier edits. For example,
if a label fix requires changing earnings calculations, switch to complex
and resolve any new scope or product decision before changing the calculation.
Investigate technical questions directly. Respect explicit limits on delegation,
disclose any resulting review gap and never claim independent review for
your own work. Escalation alone needs no user confirmation.

## Roles and coordination

The [coordinator](agents/coordinator.md) owns readiness, assignment branch,
execution context, delegation, round counting, tracking and final delivery.
Work only within approved scope. Agents never merge PRs.
The user owns product decisions, scope changes, unresolved review disagreements,
final acceptance and manual merge. Resolve routine technical choices autonomously.
Keep the session's model, reasoning, permissions and tools. Do not disable
verification capabilities, change user-wide settings or bypass approvals.

The primary agent always holds the coordinator role. Where roles coincide,
perform their duties directly and omit internal handoffs. Only the implementer
edits application code, runs implementation checks and creates the PR.
When required, the reviewer independently reports findings and evidence.
The coordinator preserves those conclusions. Use sequential handoffs and
one writer at a time in a shared checkout.

Start fresh delegates for each task with focused context excluding unrelated
conversation. Reuse them during corrections and re-review within that task.

Each role performs its assigned live checks directly. Reviewers use a fresh
session for [risk and coverage gaps](#visual-pr-evidence).
Diagnose recoverable failures. The coordinator requests only access
the user alone can grant and resumes affected checks when available.

Project-scoped native role instructions are versioned in
[`implementer.toml`](../.codex/agents/implementer.toml) and
[`reviewer.toml`](../.codex/agents/reviewer.toml). Select the configured role when
dispatching rather than relying on a generic worker's name. Verify actual loading;
file existence alone is insufficient. If native loading is unavailable, obtain
agreement on explicit-instruction fallback before claiming configuration complete.
A request not to edit is a role boundary, not a separate security sandbox.

## Execution context

In the handoff, link the specification or summarize the approved chat request,
including scope, criteria, edge cases and constraints. Preserve approved decisions.
Include readiness, branch/base, relevant files, sourced findings, labeled
hypotheses, validation considerations, open questions and correction count
(initially zero). Reuse this context for review without adding a task section.
Blocked intake records the issue and needed decision in the assignment
without creating a branch or dispatching implementation.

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

Apply only the rows for the selected [execution level](#execution-levels).
For simple work report the checked head and checks in place of a reviewed
head and verdict. For standard work the primary agent sends the completed
implementation straight to the reviewer and handles any corrections.

Start with [AGENTS.md](../AGENTS.md), the approved task or request and its execution
context. Use already loaded instructions. Send paths and section links instead
of copying rules, history or entire documents. Include workspace, branch,
base, expected outputs and current round in delegated assignments.

- Both delegates follow [roles and coordination](#roles-and-coordination),
  [Git restrictions](#git-and-pr-delivery), [findings and validation](#findings-and-validation)
  and [correction limits](#correction-rounds-and-escalation). Delegates must not spawn agents.
  For read-only exercises report decisions without editing, publishing,
  creating PRs or counting simulation as executed validation.
- For product behavior select relevant [requirements](requirements.md).
  For application work select relevant [architecture](architecture.md) and
  follow root rules for placement, installed Next.js guides and database work.
  For signed-in checks include the [session procedure](supabase.md#local-signed-in-validation)
  in each handoff. For UI include applicable [screen and design references](screens.md#visual-design-references)
  and [visual PR evidence](#visual-pr-evidence). For workflow documentation
  use the affected policies and their references.
- Reviewers follow [review and evidence](#review-and-evidence). Report blockers and decisions
  affecting scope promptly to the coordinator with evidence and a concrete
  question when needed. Continue independent work. The final response signals
  completion. No separate notification, routine acknowledgement or scheduled
  progress report is required.

| Handoff                                    | Required input                                                                                                            | Expected output                                                                       | Next responsible role |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | --------------------- |
| User to coordinator                        | Task/request and approved references                                                                                      | Readiness decision; when ready, branch/base and tracking started                      | Coordinator           |
| Coordinator to implementer                 | Ready task or scoped request, execution context, workspace, branch, rules, and checks                                     | Implementation, PR to `develop`, head commit, checks, and evidence                    | Implementer           |
| Implementer to coordinator                 | PR, base/head, changed files, behavior, criteria coverage, checks, evidence, blockers, suggestions and limitations        | Recorded result and focused independent review assignment                             | Coordinator           |
| Coordinator to reviewer                    | Task or scoped request, source references, PR, base/head, checks, and evidence                                            | Independent code, functional, and applicable visual review                            | Reviewer              |
| Reviewer to coordinator                    | Base/head, criteria coverage, three perspectives, checks, evidence, findings, verification steps, limitations and verdict | Recorded findings; correction assignment within remaining budget, or delivery         | Coordinator           |
| Coordinator to implementer for corrections | Blockers, expected verification, current head, and round number                                                           | Scoped fixes, new head, checks, and responses, returned to coordinator for re-review  | Implementer           |
| Coordinator to user on escalation          | Current state/PR, evidence, attempted resolutions, impact, and concrete question                                          | Decision needed to continue                                                           | User                  |
| Coordinator to user on delivery            | PR, reviewed head, criteria coverage, checks, review result, rounds, optional suggestions, limitations                    | Human review/manual merge, or direction for blocked work                              | User                  |
| Coordinator prepares ready delivery        | Implementation, required checks, and applicable independent review complete                                               | Final tracking reviewed where applicable, delivery recorded, human acceptance pending | Coordinator           |

Identify the exact base and head for each review. Before delivery apply
[validation and revision changes](#validation-and-revision-changes).

### Validation and revision changes

The implementer runs task-specific and [project checks](../AGENTS.md#validation).
For simple work the primary agent also checks the diff and criteria. For
standard and complex work the reviewer assesses check coverage and evidence
and performs [independent review](#review-and-evidence). At every level the
coordinator verifies coverage at the delivery head and records any gaps.

For each deterministic check, record the command, tested commit, result and
relevant output or run link. Include material inputs and environment details
without secrets. Local evidence is sufficient unless the task requires CI.
Reuse a verified pass without repeating it only when all of the following hold:

- The evidence identifies a trustworthy run of the required command and scope.
- Compare the tested revision with the delivery candidate, including changed
  base, uncommitted inputs and generated files where relevant. No difference
  affects the check, its dependencies, configuration or test data.
- The runtime, tool versions, environment and external state still apply.

Record why a result carries forward across revisions. Rerun affected checks
when evidence is stale, incomplete or uncertain, even at the same commit.
For example, a changed build setting invalidates a prior build. Missing,
skipped, failed or unavailable required validation blocks readiness.

After review, compare the full delta from the reviewed revision. If only
tracking metadata changed (task status or PR link), the coordinator may
verify that diff, formatting, links and consistency with the PR and review
record without another independent review. Record the reviewed and delivered
heads separately. For any other change, including criteria, code, configuration
or workflow instructions, reassess risk, rerun affected checks and obtain
renewed independent review of affected changes and behavior at the new head
for standard and complex work. An earlier verdict cannot approve changed behavior.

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

For assignments with independent review, the maximum is **two automatic correction rounds after the initial review**:

1. Initial implementation and review.
2. Correction round 1 and re-review.
3. Correction round 2 and final re-review.

A round is one batch of corrections followed by the reviewer's recheck; multiple
findings in a batch do not consume separate rounds. The coordinator tracks the count in the PR
review record. Newly discovered blockers join the remaining budget; they do
not reset it. If no blockers remain and required checks are complete, deliver.

For reviewed work, dispatch review after implementation and each correction. After
the final review, it delivers either a ready PR or a blocked PR with evidence;
there is no third automatic correction. A clean earlier review skips remaining rounds.

If blockers remain after round 2, stop automatic corrections and hand the current
PR and evidence to the user. Additional rounds require an explicit user decision.
Escalate product ambiguity, scope changes necessary to complete the assignment,
unresolved blocking review disagreements, and missing permissions or infrastructure
when they require a user decision to proceed rather than waiting for the round
limit. Resolve routine technical problems autonomously within scope. Optional
improvements wait for the final PR handoff and never trigger escalation.
Distinguish a blocked handoff from a ready-for-merge delivery.

User-requested changes after delivery are checked against the agreed scope. They
require appropriate implementation, validation and review for the reassessed level. Preserve existing
review requirements and the correction budget.

## Records and task status

The coordinator tracks agent work in one place per assignment:

- **Planned task.** Update only the [task status line](milestones/readme.md#task-structure-and-status)
  on the feature branch. Set `in_progress` at start and add the PR link once.
  Keep approved scope changes in the specification. Leave indexes alone on
  status changes.
- **Chat-only request.** Track work in the conversation until PR creation,
  then use a single agent status in the PR description. Include the approved
  scope, criteria, relevant edge cases, constraints and decisions so another
  session can resume from the PR alone. Start the PR at `in_progress`.
  The coordinator directs the implementer to update the PR.

For both paths the PR holds implementation details, criteria coverage,
reviewed commits, findings, correction responses and count. Preserve review
history. Link CI runs and other evidence at the checked commit instead of
copying logs. Summarize local checks with commands and outcomes. Include
[visual evidence](#visual-pr-evidence) when applicable. Record blockers and
needed decisions in the PR or, before it exists, in the handoff.

Keep work `in_progress` while blocked or awaiting checks or review. Once required
validation and any required independent review pass without blockers, set `done` before
delivery. Include any tracking commit in the same PR and any required final review.
GitHub approval and merge state alone track human acceptance and manual merge.
Report both as pending at delivery. No post-merge edit or monitor is required.
For documentation accepted directly by the user without a PR, record that
acceptance in the task or chat and mark the work `done`.

When blockers or requested changes reopen delivery, restore `in_progress` in
the same location. Preserve prior evidence and the correction count, record
the changed scope or blocker and repeat affected checks and any required independent review
before returning to `done`. If a follow-up PR is required, link its predecessor
and continue tracking on the new branch or in the new chat-only PR.

Final reporting gives the outcome first, then the PR (when applicable), acceptance
coverage, checks and evidence, reviewer conclusion (or why review did not apply), correction count, optional
suggestions, material limitations, and any decision or manual merge still needed.
