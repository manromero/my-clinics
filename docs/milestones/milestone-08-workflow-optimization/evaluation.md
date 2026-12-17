# Milestone 08 — Workflow evaluation

**Decision after discussion.** Keep all three levels and independent review
for standard and complex work. Read instructions by role and stage, batch
administrative updates and reuse verified deterministic passes.
The evidence supports specific process improvements. It cannot establish faster
product delivery at equal quality.

## What we measured

Each row covers the primary and assigned delegates through first delivery.
Elapsed time counts overlap once, includes pauses and excludes merge delay.
Cached input, uncached input and output are rounded independently in thousands
of tokens. Tasks 01–08 used `gpt-6.3-astra` at medium reasoning. Each
started under the preceding merged workflow. Task 09 and its review are excluded
entirely because the reasoning level differs.

| Task and scope         | Starting revision | Agents |  Cached | Uncached | Output | min:sec |
| ---------------------- | ----------------- | -----: | ------: | -------: | -----: | ------: |
| 01 Measurement tooling | `23c68aa`         |      3 | 2,437.6 |    100.7 |   14.0 |    9:37 |
| 02 Waiting             | `638352e`         |      3 | 1,835.3 |     87.3 |    9.3 |    6:52 |
| 03 Instruction routing | `327c0b9`         |      3 | 2,317.8 |    117.4 |   13.2 |    8:23 |
| 04 Tracking            | `e8cc44b`         |      3 | 1,655.0 |     91.1 |    9.8 |    7:33 |
| 05 Execution levels    | `4409ae6`         |      3 | 1,614.8 |    101.2 |    9.3 |    6:17 |
| 06 Validation          | `e8c302b`         |      2 |   916.5 |     64.7 |    5.6 |    4:37 |
| 07 Visual policy       | `489d27b`         |      2 |   941.3 |     67.7 |    6.2 |    4:15 |
| 08 CI and tooling      | `459b3fe`         |      2 | 2,719.6 |     93.5 |   11.6 |   11:06 |

The separate [product baseline](https://github.com/manromero/my-clinics/pull/79)
began at `f1a667e` with three roles on `gpt-6.1-sol` at medium reasoning
(30,010.4k cached, 431.3k uncached, 84.0k output, 61:34). It included signed-in
checks, a branch exception, user feedback, screenshot approval and a catalogue
extension. No subsequent product run covered any level. No comparable scope
intervention was documented in 01–08. Nested experiments such as 03's separate
CLI sessions fall outside the role totals.

## Evidence behind the recommendations

- **01 — Retired after validation.** A recount matched the baseline. A single product
  reference on another model cannot justify permanent measurement.
- **02 — Keep interruptible waits.** Both a simulated blocker and completion
  woke the coordinator in [#81](https://github.com/manromero/my-clinics/pull/81).
  Two of seven agent waits expired in 01, zero of 19 in 02–08. Different
  assignments and timeout lengths limit any inference about delivery speed.
- **03 — Keep routing, narrow reads.** All three supplied-context pairs in
  [#82](https://github.com/manromero/my-clinics/pull/82) used less uncached input.
  Yet the combined UTF-8 size of the root instructions, reviewer role and
  workflow contract went from 22.3 kB before 01 to 20.1 kB after 03 and
  27.8 kB after 08. Read only the required sections. Size alone cannot
  establish token savings.
- **04 — Keep one status.** After the index migration, 06–08 each changed one
  status line and left the index alone. Combine the PR link and final status
  where feasible, as in 07. Chat-only and reopened delivery were walkthroughs.
- **05 — Retain three levels provisionally.** Reserve solo work for local,
  reversible edits without consequential dependencies. Default to primary plus
  reviewer for standard work. Keep separate coordination, implementation and
  review for sensitive or coupled work. The extra coordinator's benefit and
  solo defect rate remain unknown.
- **06 — Keep conditional reuse and independent testing.** Tracking alone
  required no second reviewer pass in 07–08. Recheck changed inputs, behavior
  and uncertain evidence. The reviewer's average uncached input grew
  from 19.0k in 04–05 to 29.4k in 06–07.
- **07 — Keep one published set, clarify copy risk.** The exercise caught a
  missing mobile error view. [#86](https://github.com/manromero/my-clinics/pull/86)
  flagged ambiguous wording about text changes. A long label can require live
  responsive checks. Visual coverage and savings on real screens remain untested.
- **08 — Keep automation and verify reuse.** [Initial CI](https://github.com/manromero/my-clinics/actions/runs/50086664527)
  passed on a revision where independent review caught a valid directory
  link being rejected.
  [#87](https://github.com/manromero/my-clinics/pull/87) fixed it in one round
  with regression coverage. [Final CI](https://github.com/manromero/my-clinics/actions/runs/50087787486)
  ran the application suite again after a status-only commit because the full PR
  still included code. [PR #88](https://github.com/manromero/my-clinics/pull/88)
  requires matching inputs and an actual successful application step on the
  previous head. Uncertain evidence triggers fresh checks.

## Efficiency signals

Across the nearest policy tasks before and after the team change (04–05 vs
06–07), mean uncached input fell 31%, output 38% and elapsed time 36%
(6:55 to 4:26). Recorded tool calls fell from 51 to 30.5 and assistant messages
and sends from 17 to 9 per task. The two pairs also differed in scope, with
346 versus 126 added and deleted lines outside this milestone directory.
Including 08 in the later group shrinks the time difference to 4%. These
unmatched samples combine several policy changes.

## Open hypotheses

Reviews recorded one blocker, one correction round and one optional suggestion
across eight tasks. Later regressions and missed defects are unknown. Faster
product work, unchanged defect detection and lower cost all remain unverified.
Revisit the defaults if product work exposes lost coverage, rework or
unnecessary handoffs. Preserve human merge control.
