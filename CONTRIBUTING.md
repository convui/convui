# Contributing to convui

Thank you for contributing. Public code, docs, comments, commits, and examples must be in **English**.

## Setup

```bash
pnpm install
pnpm build
pnpm test
```

Requirements: Node.js >= 22 (CI runs Node 22 and 24), pnpm 11+ (the exact version is pinned in `packageManager`).

## Workspace layout

```text
packages/protocol       — schemas and validation
packages/core           — conversation engine
packages/vue            — Vue adapter (headless)
packages/ui             — optional styled components
packages/api-contracts  — consumer contract tests against the built dist entrypoints (private)
apps/playground         — local demo app
apps/docs               — VitePress site; guides live in apps/docs/guide
examples/               — runnable public-API examples (typechecked and executed against dist)
docs/                   — links to the guides in apps/docs/guide, plus progress.md
```

## Scripts

| Command           | Purpose                                                                |
| ----------------- | ---------------------------------------------------------------------- |
| `pnpm dev`        | Start the playground (:5173) and the docs (:5174, proxied at `/docs/`) |
| `pnpm build`      | Build all packages                                                     |
| `pnpm test`       | Unit tests (packages, playground) and the runnable examples            |
| `pnpm typecheck`  | TypeScript checks, including docs, examples and the published `.d.ts`  |
| `pnpm lint`       | ESLint                                                                 |
| `pnpm format`     | Prettier (`pnpm format:check` in CI)                                   |
| `pnpm check:pack` | Packs every public package and checks exports, files and the manifest  |
| `pnpm docs:build` | Production VitePress build                                             |
| `pnpm dev:smoke`  | Starts the dev servers and checks that playground and docs respond     |
| `pnpm audit:prod` | Audit of production dependencies                                       |
| `pnpm clean`      | Remove build output and caches                                         |

## Development rules

- Prefer Composition API and strict TypeScript.
- Keep `@convui/protocol` free of framework dependencies.
- Avoid circular package dependencies.
- Treat all AI-originated data as untrusted; validate with Zod.
- Never execute arbitrary JavaScript from protocol payloads.
- Add tests for protocol validation, streaming, actions, and Vue rendering.
- Use Changesets (`pnpm changeset`) for user-facing package changes. `@convui/protocol`, `@convui/core`, `@convui/vue` and `@convui/ui` are released together with one version (changesets `fixed` group). Do not publish without maintainers' approval.
- Internal `@convui/*` packages are `peerDependencies` (plus `devDependencies` with `workspace:^`) of the packages that use them, never `dependencies`: an application must get a single copy of `@convui/vue` (provide/inject keys, default registry). `vue` and `zod` are peers too.
- `@convui/core` and `@convui/protocol` must not import Vue or the UI packages, or use browser-only globals; ESLint and their `lib: ["ES2022"]` tsconfig enforce it.

## Pull requests

1. Keep PRs focused.
2. Ensure the CI gates pass locally: `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm check:pack`, `pnpm docs:build` and `pnpm dev:smoke`.
3. Update docs when behavior or the protocol changes.
4. Do not commit secrets or API keys.

## Code of conduct

Be respectful and constructive. This project is international and provider-agnostic.
