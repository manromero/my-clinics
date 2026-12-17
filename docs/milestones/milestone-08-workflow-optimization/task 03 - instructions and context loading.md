# Task 03 — Instructions and context loading

Status: `done`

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

[PR #82](https://github.com/manromero/my-clinics/pull/82) centralizes shared
rules and routes role-specific handoffs. Independent review of `70a3f86`
found no blocking or optional issues. Formatting, links, TOML and whitespace
checks passed.

Fresh paired documentation, signed-in UI and database/type simulations selected
the expected sources and checks. With equal cached input, uncached input fell
in all three pairs. Only the baseline UI reviewer requested rereading supplied
files. These were supplied-text decisions, not observed filesystem reads or
end-to-end savings. The PR records the method and limitations.
