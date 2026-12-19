# MyClinics

A web application for a dental professional to manage clinics, activity, and income.

The current starter uses Next.js App Router, TypeScript, Tailwind CSS v4, ESLint, and Prettier, with source code under `src/` and the `@/*` import alias. Dependencies are managed with pnpm. Existing CSS Modules remain supported.

## Local development

Use Node.js 24 (the version used to create the project) and the pnpm version declared in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000).

## Hosted database development

Follow the [Supabase setup guide](docs/supabase.md). Database development uses
hosted development projects with synthetic data; Docker and a local Supabase
runtime are not required. Configure the root environment variables to display
saved clinics at `/clinics`. See [Persistent clinic listing](docs/supabase.md#persistent-clinic-listing).

## Styling

Tailwind CSS runs through `@tailwindcss/postcss` in `postcss.config.mjs` and is imported in `src/app/globals.css`. Add utility classes directly to components; source detection is automatic, so no `tailwind.config.js` is needed for the current setup.

See the [Tailwind CSS guide for Next.js](https://tailwindcss.com/docs/installation/framework-guides/nextjs) and [project styling conventions](docs/architecture.md#nextjs-and-styling).

## Commands

| Command              | Purpose                                      |
| -------------------- | -------------------------------------------- |
| `pnpm dev`           | Start the development server                 |
| `pnpm build`         | Create a production build                    |
| `pnpm start`         | Serve the production build                   |
| `pnpm lint`          | Run ESLint and architecture checks           |
| `pnpm typecheck`     | Generate Next.js types and check TypeScript  |
| `pnpm format`        | Apply Prettier formatting                    |
| `pnpm format:check`  | Check formatting                             |
| `pnpm check:app`     | Run lint, types, formatting, tests and build |
| `pnpm check:docs`    | Check Markdown, local links and task status  |
| `pnpm check:tooling` | Test the validation commands                 |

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

## Initial scope

1. Manage clinics, each with a default percentage and active/inactive state.
2. Record activity with percentage-based fees or direct amounts.
3. Display a monthly summary by clinic.

These modules have not been implemented yet. Their behavior is defined in the requirements and screens documents above.

See the [official Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation).
