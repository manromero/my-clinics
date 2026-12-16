# Task 03 — Instructions and context loading

Status: `in_progress`

## Objective

Reduce repeated reading and duplication across roles.

## Scope

Map shared rules to the [workflow contract](../../development-workflow.md), keep routing in [AGENTS.md](../../../AGENTS.md) and limit role instructions to role-specific decisions. Link relevant sections from handoffs.

## Dependencies

Task 02 and the existing role definitions.

## Acceptance criteria

- Each rule has one authoritative definition. A fresh agent can identify its role, scope, relevant sources and required checks without receiving unrelated history.
- Mandatory Next.js, database, Git and evidence instructions remain discoverable and apply when triggered.

## Validation

Trace a documentation request, a UI change and a database change in fresh contexts. Check source selection and compare repeated reads and uncached input.

## Progress notes

Implementation and independent review pending.

## Execution context

Ready on `feature/instructions-context-loading` from updated `develop` at
`327c0b97255988d6dde7654ae20f85376650e7c8`. Task 02 is integrated. The
[coordinator](../../agents/coordinator.md), [implementer](../../../.codex/agents/implementer.toml)
and [reviewer](../../../.codex/agents/reviewer.toml) repeat contract rules.
Preserve role boundaries, wait behavior, validation and delivery policy.
Exclude product changes and later milestone tasks. No open questions.
Correction rounds used: 0.

Check formatting, links, TOML and source routing in fresh read-only scenarios.
Reduced repeated reads and uncached input are hypotheses. Use the
[measurement guidance](measurement.md) privately and flag confounders.
