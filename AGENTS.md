# Agent instructions

MyClinics is a web application for a dental professional to manage clinics, activity, and income.

## Project essentials

- Use pnpm for dependencies and scripts; use the version declared in `package.json` and keep `pnpm-lock.yaml` as the lockfile.
- Supabase development uses hosted databases and repository assets in `supabase/`. Before database, integration or generated-type changes, read [database agent rules](supabase/AGENTS.md) and the [Supabase guide](docs/supabase.md). Follow [application configuration](docs/supabase.md#application-configuration) for server variables and [synthetic sessions](docs/supabase.md#local-signed-in-validation) for private checks.
- Use Next.js App Router, TypeScript, and Tailwind CSS v4 via the PostCSS plugin.
- Write all project documentation in English.
- Follow [architecture](docs/architecture.md) for code placement, dependencies, shared components and catalogue ownership.
- Follow [coding standards](docs/coding-standards.md) for language, naming, types and state, and [testing](docs/testing.md) for colocated tests, journeys and live catalogue validation.
- Before creating branches, committing, merging or tagging releases, read the [Git workflow](docs/git-workflow.md).
- For framework review, consult the relevant installed Next.js guide below.

## Workflow roles

Answer informational questions directly. Before implementation preparation,
the primary agent selects an [execution level](docs/development-workflow.md#execution-levels)
and follows the [coordinator](docs/agents/coordinator.md). Delegates keep their
assigned role and start at the [handoff contract](docs/development-workflow.md#handoff-contract).
Read linked sections for the current role, stage and risks. Reuse loaded
instructions and revisit affected sections when the scope or revision changes.

## Validation

For application changes, run `pnpm lint` (includes the [dependency checks](docs/architecture.md#automated-dependency-checks)), `pnpm typecheck` and `pnpm format:check`.
Run `pnpm build` for changes affecting the production build. For documentation only, use
`pnpm check:docs` once for formatting, links and task tracking. Credit steps
already covered by [verified results](docs/development-workflow.md#validation-and-revision-changes).
Report checks that could not run.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
