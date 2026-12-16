# Agent instructions

MyClinics is a web application for a dental professional to manage clinics, activity, and income.

## Project essentials

- Use pnpm for dependencies and scripts; use the version declared in `package.json` and keep `pnpm-lock.yaml` as the lockfile.
- Supabase development uses hosted databases and repository assets in `supabase/`; before database, integration or generated-type changes, read [database agent rules](supabase/AGENTS.md) and the [Supabase guide](docs/supabase.md).
- Use Next.js App Router, TypeScript, and Tailwind CSS v4 via the PostCSS plugin.
- Write all project documentation in English.
- Before adding UI, working on shared components or catalogue specimens, or choosing code placement, follow [architecture](docs/architecture.md) for organization, colocated tests and live catalogue validation.
- Before creating branches, committing, merging or tagging releases, read the [Git workflow](docs/git-workflow.md).
- For framework review, consult the relevant installed Next.js guide below.

## Workflow roles

For implementation, the primary agent selects an [execution level](docs/development-workflow.md#execution-levels)
before preparation and follows the [coordinator role](docs/agents/coordinator.md).
Implement simple changes alone, standard changes with independent review,
and delegate implementation and review separately for complex changes.
Delegates keep their assigned role and follow the
[handoff contract](docs/development-workflow.md#handoff-contract).
Informational questions do not start implementation.

## Validation

For application changes, run `pnpm lint`, `pnpm typecheck`, and `pnpm format:check`. Run `pnpm build` for changes affecting the production build. For documentation-only changes, check formatting and links. Report checks that could not run.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
