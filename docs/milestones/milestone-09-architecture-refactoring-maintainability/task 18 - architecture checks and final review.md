# Task 18 — Enforce architecture and perform the final review

Status: `pending`

## Objective

Verify that the architecture lowers the cost of change and that future
contributors can keep the codebase consistent using ordinary project checks.

## Scope

Depends on Tasks 01–17. See the [milestone validation plan](readme.md#validation).

- Compare the final application with the baseline from Tasks 01–02. Review
  cycles, route-private imports, UI dependencies in business rules, server
  boundaries, abandoned implementations, repeated conversions and test placement.
- Automate reliable boundary checks using existing lint and test commands
  where practical. Evaluate stricter TypeScript options, unused-code analysis
  and new tools against real findings, false positives and maintenance cost.
  Keep subjective component and abstraction decisions in review.
- Reconcile the README, architecture, coding and testing guides, agent
  instructions, environment examples and [Supabase guidance](../../supabase.md)
  with the delivered system. Document required server variables by name only.
  Retain useful history and avoid copying validation logs into specifications.
- Request an independent review of the resulting architecture and exercise
  the regression suite. Preserve the [existing workflow](../../development-workflow.md).
  No new product screens, migrations, deployment or permanent measurement service.

## Acceptance criteria

- Compare like-for-like counts of application files, tests and dependencies.
  Explain significant growth, necessary exceptions and remaining debt.
  Demonstrate that adopted checks reject representative invalid imports or
  configurations and pass on the delivered tree.
- Trace adding Settings, configuring Activity IRPF while keeping invoice
  withholding fixed, and adding an annual report as design exercises only.
  Identify affected owners, files and tests and compare them with the
  [starting paths](readme.md#maintainability-baseline). Explain any
  surprising dependencies.
- Verify one live clinic save path, matching monthly figures, private PDF
  recovery and independent session, draft and navigation checks. Identify
  the exact scope of local, browser and hosted evidence and any limitations.
- Confirm new contributors can follow the current guides without mining
  old milestones. Summarize the independent review, resolved regressions
  and outstanding decisions for human acceptance.
