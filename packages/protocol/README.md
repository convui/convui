# @convui/protocol

Versioned conversational UI protocol for [convui](https://github.com/convui/convui): Zod schemas, TypeScript types and runtime validation for messages, blocks, actions and streaming events. Framework-agnostic and free of DOM and Vue dependencies.

## Install

```bash
pnpm add @convui/protocol zod
```

`zod` (`^4.6.7`) is a peer dependency: the schemas exported here are built with your application's copy of Zod.

## Usage

```ts
import { safeParseMessage } from '@convui/protocol'

const result = safeParseMessage(untrustedJson)
```

The package is ESM-only and requires Node.js 22 or later for server-side use.

## Documentation

- [Protocol](https://github.com/convui/convui/blob/main/apps/docs/guide/protocol.md)
- [Security](https://github.com/convui/convui/blob/main/apps/docs/guide/security.md)

## License

[MIT](./LICENSE)
