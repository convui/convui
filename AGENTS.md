
# Convui — Agent Instructions

## 1. Project Principles

- Convui is framework-agnostic and provider-agnostic.
- Vue 3 is the first supported UI adapter.
- Preserve the existing package boundaries.
- Keep TypeScript strict and public APIs strongly typed.
- Prefer composition over inheritance.
- Do not introduce unnecessary dependencies.

## 2. Development Workflow

- Read the existing implementation before making changes.
- Work exclusively within the approved phase scope.
- Do not start subsequent phases without maintainer approval.
- Do not rewrite existing architecture without approval.
- Identify breaking changes before implementing them.
- Preserve unrelated changes in the working tree.
- Never remove or weaken tests to make quality gates pass.
- Every functional change must update the corresponding technical
  documentation in the same phase (APIs, contracts, props, emits,
  slots, states, examples, limitations, and breaking changes).
  Overlapping guides are canonical under `apps/docs/guide/`;
  repo-root `docs/*.md` symlinks to those files for GitHub browsing.
  VitePress-only pages (getting-started, theming, components) stay
  under `apps/docs/`. Do not reintroduce divergent copies.

## 3. Architecture

- @convui/protocol: versioned contracts and runtime validation.
- @convui/core: framework-agnostic conversation engine.
- @convui/vue: Vue adapter and conversational renderers.
- @convui/ui: styled UI components.

Dependencies must follow the existing package boundaries.

Do not introduce Vue or browser-specific dependencies into
framework-agnostic packages.

## 4. Security

- Treat model responses and external payloads as untrusted.
- Validate all external data at runtime.
- Enforce resource and streaming limits.
- Never execute arbitrary code from protocol payloads.
- Actions require explicit host registration and authorization.
- AI-generated confirmation is not user consent.
- Never expose credentials, secrets or sensitive information.
- Do not disable security checks to pass CI.
- Privileged operations require server-side authorization.

## 5. Design System

- Use the approved Convui visual identity.
- Respect design tokens and component specifications.
- Support Light and Dark themes.
- Keep styles customizable through CSS variables.
- Do not require Tailwind or a specific icon library.
- Do not introduce visual changes outside the approved scope.
- Use accessible semantic HTML and keyboard interactions.
- Respect prefers-reduced-motion.
- The VitePress site (`apps/docs`) is the official interactive catalog of the
  design system. The Design System sidebar groups Foundations, Primitives, and
  Conversation. Add Generative Blocks and Composition when their documentation
  ships. Keep Foundations topics in their own pages under `apps/docs/design-system/`
  and preserve the Foundations overview URL and deep links.
- Document new UI in its matching VitePress section, with interactive examples
  that respect `vp-raw` and work in both themes. The Design Tokens reference reads
  token definitions and values from `@convui/ui`. Keep the main Playground focused on
  conversational integration and use VitePress as the sole design-system catalog.
- **Nenhum componente do design system é considerado concluído sem sua
  implementação, testes e documentação interativa correspondente no VitePress.**
  (No design-system component is complete without its implementation, tests and
  its interactive VitePress documentation page.)

## 6. Code Quality

- Avoid any unless explicitly justified.
- Avoid unnecessary type assertions.
- Do not silently suppress errors.
- Write regression tests for bug fixes.
- Keep exported APIs documented.
- Preserve SSR compatibility where applicable.
- Avoid shared mutable global state.

## 7. Quality Gates

Before declaring a task complete, execute:

1. pnpm build
2. pnpm typecheck
3. pnpm lint
4. pnpm test
5. pnpm format:check
6. pnpm audit --prod
7. pnpm docs:build
8. pnpm --filter @convui/docs typecheck

When the unified development environment or docs routing
changed, also run `pnpm dev:smoke` (or an equivalent check
of `http://localhost:5173/` and `http://localhost:5173/docs/`).

Validate using a clean environment when required.

Report actual results. Never claim a command passed
if it was not executed.

## 8. Git and Repository Governance

- The maintainer controls approvals and merges.
- Never commit directly to main without authorization.
- Never push, merge, tag or publish automatically.
- Never force-push or rewrite repository history.
- Use Conventional Commits.
- Respect branch protection and required CI checks.

## 9. Internal Reports

All implementation, audit and review reports must be
written to .reports/.

The directory must remain excluded by .gitignore.

Reports must include:
- Scope and changes.
- Modified files.
- Technical decisions.
- Executed quality gates.
- Regression tests.
- Breaking changes.
- Known limitations.

Never include credentials or secrets in reports.

## 10. Completion Criteria

A task is complete only when:
- Approved scope has been implemented.
- Required tests and quality gates pass.
- Known limitations are documented.
- No unrelated changes were introduced.

Stop after completing the assigned phase.
Wait for independent review and maintainer approval
before starting the next phase.
