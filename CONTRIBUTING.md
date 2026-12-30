# Contributing to convui

Thank you for contributing. Public code, docs, comments, commits, and examples must be in **English**.

## Setup

```bash
pnpm install
pnpm build
pnpm test
```

Requirements: Node.js >= 20, pnpm 11+.

## Workspace layout

```text
packages/protocol  — schemas and validation
packages/core      — conversation engine
packages/vue       — Vue adapter (headless)
packages/ui        — optional styled components
apps/playground    — local demo app
docs/              — architecture and protocol docs
```

## Scripts

| Command          | Purpose              |
| ---------------- | -------------------- |
| `pnpm dev`       | Start the playground |
| `pnpm build`     | Build all packages   |
| `pnpm test`      | Run unit tests       |
| `pnpm typecheck` | TypeScript checks    |
| `pnpm lint`      | ESLint               |
| `pnpm format`    | Prettier             |

## Development rules

- Prefer Composition API and strict TypeScript.
- Keep `@convui/protocol` free of framework dependencies.
- Avoid circular package dependencies.
- Treat all AI-originated data as untrusted; validate with Zod.
- Never execute arbitrary JavaScript from protocol payloads.
- Add tests for protocol validation, streaming, actions, and Vue rendering.
- Use Changesets (`pnpm changeset`) for user-facing package changes. Do not publish without maintainers' approval.

## Pull requests

1. Keep PRs focused.
2. Ensure `pnpm build`, `pnpm test`, `pnpm typecheck`, and `pnpm lint` pass.
3. Update docs when behavior or the protocol changes.
4. Do not commit secrets or API keys.

## Code of conduct

Be respectful and constructive. This project is international and provider-agnostic.
