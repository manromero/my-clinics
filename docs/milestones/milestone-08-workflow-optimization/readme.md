# Milestone 08 — Development workflow optimization

## Objective

Reduce token use and delivery time while preserving defect detection, traceability and human control of merges. Apply each accepted improvement during this milestone and retire measurement at the end.

## Scope and submilestones

1. Establish a temporary baseline (01).
2. Reduce coordination, context and documentation overhead (02–04).
3. Adapt the team, review and visual evidence to risk (05–07).
4. Automate repeatable checks, evaluate results and remove measurement tooling (08–09).

## Task index

| Task                                                                                                   | Status        |
| ------------------------------------------------------------------------------------------------------ | ------------- |
| [01 — Temporary measurement and baseline](task%2001%20-%20temporary%20measurement%20and%20baseline.md) | `done`        |
| [02 — Agent communication and waiting](task%2002%20-%20agent%20communication%20and%20waiting.md)       | `done`        |
| [03 — Instructions and context loading](task%2003%20-%20instructions%20and%20context%20loading.md)     | `done`        |
| [04 — Task documentation and tracking](task%2004%20-%20task%20documentation%20and%20tracking.md)       | `in_progress` |
| [05 — Risk-based execution levels](task%2005%20-%20risk%20based%20execution%20levels.md)               | `pending`     |
| [06 — Validation and independent review](task%2006%20-%20validation%20and%20independent%20review.md)   | `pending`     |
| [07 — Proportionate visual evidence](task%2007%20-%20proportionate%20visual%20evidence.md)             | `pending`     |
| [08 — Automated deterministic checks](task%2008%20-%20automated%20deterministic%20checks.md)           | `pending`     |
| [09 — Final evaluation and cleanup](task%2009%20-%20final%20evaluation%20and%20cleanup.md)             | `pending`     |

## Dependencies and rollout

Start from the [current development workflow](../../development-workflow.md) and the [Milestone 00 history](../milestone-00-development-workflow/workflow-history.md). This plan does not activate new rules.

Run tasks in order. Each assignment follows the rules active at its start, including its own review and delivery. Once a change is accepted and integrated, use it for the next assignment. Start a fresh session when required to load changed instructions or roles. Verify the active revision before comparing runs.

## Evaluation plan

After each task, collect local measurements outside the agent conversation and compare the next applicable run with the baseline and previous stage. Record scope changes, model, workflow revision and task complexity. Separate cached and uncached input, output and elapsed time. Compare similar work and flag missing or confounded observations.

Track review findings, correction rounds, later regressions and user interventions alongside efficiency. Investigate quality regressions before carrying a change forward. Adjust or revert harmful changes through the normal delivery process.

Use already assigned product work where available, aiming for one simple, one standard and one complex example. Separate these from workflow edits. Record coverage gaps without inventing product work or claiming unmeasured savings.

## Completion criteria

- All nine tasks have met their acceptance criteria under the applicable workflow.
- A concise summary records measured results, quality trade-offs, limitations and the chosen execution levels.
- Temporary measurement assets and instructions are removed. Future work runs without telemetry obligations.
