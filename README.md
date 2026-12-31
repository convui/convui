# convui

Open-source infrastructure for **conversational and generative UI** with Vue 3.

convui turns structured AI responses into interactive, composable, accessible interfaces — text, cards, lists, tables, progress, checklists, and actions — without locking you to any AI provider.

## Packages

| Package                                   | Description                                                  |
| ----------------------------------------- | ------------------------------------------------------------ |
| [`@convui/protocol`](./packages/protocol) | Versioned message/block schemas and runtime validation (Zod) |
| [`@convui/core`](./packages/core)         | Framework-agnostic conversation engine and transports        |
| [`@convui/vue`](./packages/vue)           | Headless Vue 3 composables and renderers                     |
| [`@convui/ui`](./packages/ui)             | Optional styled components and theme tokens                  |

## Quick start

Requirements: Node.js >= 22, pnpm 11+.

```bash
pnpm install
pnpm build
pnpm dev        # playground (:5173) + docs (:5174, also at /docs/)
pnpm test
pnpm typecheck
pnpm lint
```

## Principles

- Vue 3 + Composition API + strict TypeScript
- Framework-agnostic core (future React / Svelte / Nuxt adapters planned)
- Headless first; styled UI is opt-in
- No mandatory Tailwind or CSS framework
- Tree-shakable, SSR-friendly
- Runtime validation of untrusted AI payloads
- Extensible via registries and plugins
- No arbitrary JavaScript execution from AI output

## Documentation

VitePress site (guide + live component demos):

```bash
pnpm docs:dev
```

Markdown sources also live under [`docs/`](./docs/):

- [Architecture](./docs/architecture.md)
- [Protocol](./docs/protocol.md)
- [Usage](./docs/usage.md)
- [Public API](./docs/public-api.md)
- [TypeScript](./docs/typescript.md)
- [Vue integration](./docs/vue-integration.md)
- [Custom blocks](./docs/custom-blocks.md) · [Custom actions](./docs/custom-actions.md) · [Custom transports](./docs/custom-transports.md)
- [Security](./docs/security.md)
- [Roadmap](./docs/roadmap.md)
- [Progress](./docs/progress.md)
- [Contributing](./CONTRIBUTING.md)

Functional examples (compiled package entrypoints): [`examples/`](./examples/).

## License

MIT for the library code. `@convui/ui` also ships the Convui Organic font files, which are licensed under the SIL Open Font License 1.1 (see `packages/ui/src/assets/fonts/OFL.txt`); its package license is `MIT AND OFL-1.1`.
