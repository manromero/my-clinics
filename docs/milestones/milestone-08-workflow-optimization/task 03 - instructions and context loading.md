# Task 03 — Instructions and context loading

Status: `pending`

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

Pending.
