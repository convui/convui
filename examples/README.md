# Convui examples (F03)

TypeScript fixtures that demonstrate public-package consumption.
They typecheck against compiled package entrypoints (`dist`) — not source aliases.
`custom-transport.ts`, `core-only.ts` and `typed-action.ts` are also executed by a
test (`apps/playground/src/examples.test.ts`, against the package sources).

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
