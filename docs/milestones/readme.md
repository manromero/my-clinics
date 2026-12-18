# Project milestones

Plan milestones and their tasks with the user. For a bounded request,
follow [assignment and readiness](../development-workflow.md#assignment-and-readiness).
Write documentation in English.

## Milestone index

| Milestone                                                                                                             | Description                                                                                      | Related PRs                                               |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| [00 — Development workflow](milestone-00-development-workflow/readme.md)                                              | Coordinator, implementer, and reviewer workflow with human PR review and merge                   | [PR #4](https://github.com/manromero/my-clinics/pull/4)   |
| [01 — Visual foundations and shared components](milestone-01-shared-components/readme.md)                             | Components catalogue, visual foundations, basic controls and shared screen structure             |                                                           |
| [02 — Clinic management](milestone-02-clinic-management/readme.md)                                                    | Clinic management, Supabase persistence and dedicated database validation credentials            | [PR #45](https://github.com/manromero/my-clinics/pull/45) |
| [03 — Authentication](milestone-03-authentication/readme.md)                                                          | Google sign-in with Supabase Auth and owner-only access to clinics                               | [PR #49](https://github.com/manromero/my-clinics/pull/49) |
| [04 — Monthly activity](milestone-04-monthly-activity/readme.md)                                                      | Filter, record, edit, and delete monthly activity with private persistence and accurate earnings | [PR #58](https://github.com/manromero/my-clinics/pull/58) |
| [05 — Monthly summary](milestone-05-monthly-summary/readme.md)                                                        | Review monthly totals and a per-clinic breakdown of saved activity                               |                                                           |
| [06 — Production readiness](milestone-06-production-readiness/readme.md)                                              | Prepare routing, activity entry, and signed-in navigation for production                         | [PR #67](https://github.com/manromero/my-clinics/pull/67) |
| [07 — Invoices](milestone-07-invoices/readme.md)                                                                      | Private clinic PDF templates, shared FileInput, live preview and download                        | [PR #76](https://github.com/manromero/my-clinics/pull/76) |
| [08 — Development workflow optimization](milestone-08-workflow-optimization/readme.md)                                | Reduce coordination overhead and adapt review and validation to risk                             |                                                           |
| [09 — Architecture, refactoring and maintainability](milestone-09-architecture-refactoring-maintainability/readme.md) | Organize business rules, simplify state and persistence, and verify maintainability              |                                                           |

Draft milestones remain subject to user approval of their scope and order.

## Task structure and status

Each milestone's `readme.md` describes its objective, submilestones,
dependencies and completion criteria and links to each task. Keep existing
paths and links. Indexes are for navigation. Treat legacy status columns
and progress summaries as historical snapshots and omit them from new
indexes. When resuming an older milestone under these rules, remove its
status column once, retaining task links.

Use `task NN - description.md` for planned work. Start with this outline.

```markdown
# Task NN — Title

Status: `pending`

## Objective

What outcome does the user need?

## Scope

Include boundaries, exclusions, relevant edge cases, constraints,
dependencies, approved decisions and links to applicable references.

## Acceptance criteria

- State observable results and how to verify them.
```

Keep the specification current when the user changes scope. Add a PR link
when available. Keep execution context in the handoff and detailed validation
in the PR and linked CI runs. No progress log is required.

| Task status   | Meaning                                                                           |
| ------------- | --------------------------------------------------------------------------------- |
| `pending`     | Planned, implementation has not started                                           |
| `in_progress` | Work started or reopened, including blocked work and outstanding checks or review |
| `done`        | Agent delivery complete, or documentation accepted directly by the user           |

Read the task's status line on the assignment branch for current agent
progress. Follow [records and task status](../development-workflow.md#records-and-task-status)
for transitions, chat-only work and human acceptance.
