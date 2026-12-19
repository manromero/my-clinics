# Testing

Start with the [accepted examples](requirements.md#accepted-examples) and
the [change paths](architecture.md#three-change-paths). Choose checks that
would fail if the behavior regressed. Use existing tools first. Evaluate a
new dependency or stricter compiler option against a concrete missed defect,
false positives and maintenance cost.

## Where to test

- Colocate focused `*.test.ts` and `*.test.tsx` files with the rule, operation
  or component. Vitest discovers them under `src`. Test pure rules with exact
  inputs and outputs, including boundary values. Use Testing Library for
  user actions, accessible names, focus and recovery.
- Group integration and browser scenarios by journey. For a clinic save,
  exercise the production form and action path with controlled storage or
  network responses. Include a lost reply and retry. A mock that redirects
  the save to a retired action cannot verify that path.
- Keep synthetic helpers local until multiple tests need them. Keep fixtures
  out of production imports. Reset cookies, timers, mocks and browser state.
  When moving tests, compare discovered cases and run them alone and together.
- Put database assertions under [supabase/tests](../supabase/tests/).
  Compare persisted and preview amounts on the same examples. Test owner
  isolation independently of browser controls.

## Shared controls and screens

Keep unit tests beside shared components. Check catalogue pages and specimens
live under `pnpm dev` at `/components` and `/components/<slug>`, without
adding specimen unit tests. Exercise changed variants in their real screens
as well. Check keyboard, focus, pending, failure and retry behavior where
applicable. Compare affected layouts with the
[design references](screens.md#visual-design-references) and follow the
[visual evidence guidance](development-workflow.md#visual-pr-evidence).

For private journeys follow [local signed-in validation](supabase.md#local-signed-in-validation).
Use synthetic accounts and record the starting state, actions, expected and
observed results, viewport when relevant and fixture cleanup. Check that an
account change during a request cannot reveal the previous owner's data.

## Running checks

Run `pnpm lint` for ESLint and the [dependency checks](architecture.md#automated-dependency-checks).

Use the [regression baseline](regression-baseline.md) to select local checks,
find historical live evidence and repeat synthetic journeys before refactoring.

Run a focused suite with `pnpm test src/lib/clinics/clinic.test.ts` or all
discovered Vitest tests with `pnpm test`. See the [command list](../README.md#commands)
and [project validation](../AGENTS.md#validation) for the applicable checks
and [reuse of verified results](development-workflow.md#validation-and-revision-changes).

Report local checks separately from browser and hosted evidence. Controlled
responses can exercise a capped page or a denied write. They cannot establish
deployed grants or row-level security. Follow the [database rules](../supabase/AGENTS.md)
and [Supabase guide](supabase.md) for authorized hosted work. Identify any
remaining gaps.
