# @convui/core

Framework-agnostic conversation engine for [convui](https://github.com/convui/convui): conversation state, streaming, transports (`MockTransport`, `HttpNdjsonTransport`), block and action registries, and the confirmation flow.

## Install

```bash
pnpm add @convui/core @convui/protocol zod
```

`@convui/protocol` and `zod` (`^4.6.7`) are peer dependencies, so your application keeps a single copy of each. Install the same version of every `@convui/*` package: they are released together.

## Usage

```ts
import { ConversationEngine, MockTransport } from '@convui/core'

const engine = new ConversationEngine({ transport: new MockTransport() })
```

The package is ESM-only and requires Node.js 22 or later for server-side use.

## Documentation

- [Lifecycle](https://github.com/convui/convui/blob/main/apps/docs/guide/lifecycle.md)
- [Custom transports](https://github.com/convui/convui/blob/main/apps/docs/guide/custom-transports.md)
- [Custom actions](https://github.com/convui/convui/blob/main/apps/docs/guide/custom-actions.md)

## License

[MIT](./LICENSE)
