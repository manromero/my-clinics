# MyClinics

MyClinics helps a dental professional manage clinics and private PDF templates,
record activity, compare monthly income and generate invoices. The interface
is in Spanish. Settings is reserved in the catalogue and unavailable in the app.

Start with [architecture](docs/architecture.md) for ownership and worked
change paths, [coding standards](docs/coding-standards.md) for implementation
and [testing](docs/testing.md) for regression checks. Next.js App Router
screens live in `src/app` and shared controls, feature rules and server
operations in `src/lib`. The `@/*` alias resolves under `src`.

## Local development

Use Node.js 24 (the version used to create the project) and the pnpm version declared in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open the [development catalogue](http://localhost:3000/components) to
explore shared controls without signing in. For the application, configure
the environment below before starting Next.js and open
[sign-in](http://localhost:3000/login).

## Hosted database development

Use an approved hosted Supabase project with synthetic data. Follow the
[application configuration](docs/supabase.md#application-configuration)
and [Google sign-in guide](docs/supabase.md#google-oauth-for-hosted-development).
Clinic saves use the private template service even without an attachment.
For automated browser checks use [isolated fixture sessions](docs/supabase.md#local-signed-in-validation).

## Styling

Tailwind CSS runs through `@tailwindcss/postcss` in `postcss.config.mjs` and is imported in `src/app/globals.css`. Add utility classes directly to components; source detection is automatic, so no `tailwind.config.js` is needed for the current setup.

See the [Tailwind CSS guide for Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) and [project styling conventions](docs/architecture.md#nextjs-and-styling).

## Commands

| Command                | Purpose                                      |
| ---------------------- | -------------------------------------------- |
| `pnpm dev`             | Start the development server                 |
| `pnpm build`           | Create a production build                    |
| `pnpm start`           | Serve the production build                   |
| `pnpm lint`            | Run ESLint and architecture checks           |
| `pnpm typecheck`       | Generate Next.js types and check TypeScript  |
| `pnpm test`            | Run the Vitest suite under `src`             |
| `pnpm db:test-tooling` | Test database tooling offline                |
| `pnpm format`          | Apply Prettier formatting                    |
| `pnpm format:check`    | Check formatting                             |
| `pnpm check:app`       | Run lint, types, formatting, tests and build |
| `pnpm check:docs`      | Check Markdown, local links and task status  |
| `pnpm check:tooling`   | Test the validation commands                 |

Use `pnpm check:docs` for documentation work. It checks repository Markdown
including new non-ignored files, local paths and Markdown anchors, one status
per task and milestone index coverage. External URLs are not fetched.
Use `pnpm check:app` for the full application suite. On failure it prints the
command output and lists skipped steps. Rerun any individual command for
verbose output.

PR validation records the tested merge commit, base and head. Both tooling
suites and documentation checks run on every PR to `develop`. Markdown-only
PRs skip application checks. For mixed PRs, CI can reuse a successful
`pnpm check:app` step from the previous head of the same PR. The base, runner
image, architecture, Node, pnpm and merged tree must match except for validated
task status lines and their PR links. The summary links the source run.
Missing or uncertain evidence triggers the full suite. Re-running a mixed PR
forces fresh checks. Manual database runs retain full validation.

## Project guidance

- [Agent instructions](AGENTS.md)
- [Git workflow](docs/git-workflow.md): `develop` → feature branch → `develop` → `main`, followed by a release tag on `main`.
- [Development workflow](docs/development-workflow.md#execution-levels) covers risk-based staffing, validation, review and manual merge. See [workflow history](docs/milestones/milestone-00-development-workflow/workflow-history.md) for role setup and earlier decisions.
- [Architecture and shared components](docs/architecture.md): application organization and shared component conventions.
- [Requirements](docs/requirements.md): confirmed scope, business rules, and acceptance criteria.
- [Milestones and tasks](docs/milestones/readme.md): validated milestones, task definitions, and progress tracking.
- [Screens](docs/screens.md): proposed screens, functionality, forms, navigation, and links to the Google Stitch visual references.
- [Alexandria design guidance](docs/screens/alexandria/DESIGN.md): visual language used by the reference screens in `docs/screens/`.

All project documentation is maintained in English.

The reference spreadsheet is kept in `docs/`, alongside the [requirements specification](docs/requirements.md). Excel files are excluded from Git.
