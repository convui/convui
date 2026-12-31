# @convui/vue

Headless Vue 3 adapter for [convui](https://github.com/convui/convui): `useConversation`, `ConversationProvider`, block renderers and the block component registry. No styles are shipped; pair it with `@convui/ui` or your own components.

## Install

```bash
pnpm add @convui/vue @convui/core @convui/protocol vue zod
```

`@convui/core`, `@convui/protocol` and `vue` (`^3.5.0`) are peer dependencies, so your application and `@convui/ui` share one copy of each. This matters: provide/inject keys and the default block component registry live in `@convui/vue`, and a second copy would not see them. Install the same version of every `@convui/*` package: they are released together.

The package is ESM-only.

## Documentation

- [Vue integration](https://github.com/convui/convui/blob/main/apps/docs/guide/vue-integration.md)
- [Custom blocks](https://github.com/convui/convui/blob/main/apps/docs/guide/custom-blocks.md)

## License

[MIT](./LICENSE)
