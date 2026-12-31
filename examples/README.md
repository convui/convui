# Convui examples (F03)

Runnable TypeScript fixtures that demonstrate public-package consumption.
They typecheck against compiled package entrypoints (`dist`) — not source aliases.

| Example               | Shows                                                           |
| --------------------- | --------------------------------------------------------------- |
| `custom-transport.ts` | Implement `Transport`                                           |
| `custom-block.ts`     | Custom block schema + Vue renderer registration                 |
| `typed-action.ts`     | `defineAction`, payload validation, consent-driven confirmation |
| `core-only.ts`        | `@convui/core` without Vue                                      |
| `vue-themed.ts`       | Vue UI with custom CSS theme tokens                             |

Run typecheck from the repo root after `pnpm build`:

```bash
pnpm --filter @convui/examples typecheck
```
