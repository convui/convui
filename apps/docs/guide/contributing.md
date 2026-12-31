# Contributing to the Component Catalog

Use this guide when adding or updating an implemented `@convui/ui` component.
The catalog is an interactive documentation surface; it is not a placeholder
for approved-but-not-yet-implemented components.

## 1. Design and scope

1. Check the
   [Convui Figma library](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4),
   the [Documentation standard](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=130-539)
   and the [Documentation layouts](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=129-3040).
   Figma defines presentation; the source code defines the public API. Record
   any divergence for the maintainer instead of resolving it silently.
2. Confirm the component belongs in `@convui/ui` and does not duplicate an
   existing primitive or conversation surface.
3. Keep public props, emits, slots and exposed methods in TypeScript.
4. Use semantic Convui tokens and theme roots. Do not hardcode primitive colors
   or introduce a second icon/component library.

## 2. Configure a playground

Reuse `ThemeCompare`, `PropsPlayground`, `DemoFrame`, `TokenSwatches` and
`CopyValue` from `apps/docs/.vitepress/theme/`.

- Render the real component from `@convui/ui`.
- Compare Light and Dark independently from the documentation theme.
- Wrap demonstrations in `vp-raw`.
- Keep controls mapped to real public props.
- Generate compilable Vue snippets from the selected values.
- Add a reset action when controls have a meaningful initial state.
- Make copy controls report success or failure accessibly.

## 3. Write the page

Start from the
[component page template](https://github.com/convui/convui/blob/main/.github/component-page-template.md),
stored outside the public catalog. Include only applicable sections:

1. Name and objective
2. Playground
3. Variants
4. Sizes
5. States
6. Composition
7. Usage
8. API
9. Tokens
10. Accessibility
11. Usage guidelines

Do not invent props, emits, slots or behaviors that are not implemented.
Keep public documentation in English.

Foundations pages follow the
[Foundations template](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4?node-id=131-140):
practical application first, then semantic token groups with Light and Dark
values and short guidance, then a link to [Design Tokens](../design-system/design-tokens).
Do not repeat the full token inventory on topic pages; the explorer reads the CSS
distributed by `@convui/ui`.

## 4. Document API and tokens

Use tables for props, emits, slots and exposed methods. State defaults and
native attribute fallthrough. List semantic tokens and component hooks
separately; document only hooks that exist in code.

## 5. Accessibility

Test keyboard focus, Enter/Space activation, native semantics, disabled and
loading behavior, accessible names, live regions and `prefers-reduced-motion`.
Verify selected text and state pairs at 4.5:1 and control boundaries and focus
indicators at 3:1 where applicable.

## 6. Navigation and links

Add the page to the correct Foundations, Primitives, Conversation, Protocol
Blocks, or future Generative Blocks group in `apps/docs/.vitepress/config.ts`.
Set `pageClass` catalog metadata through the existing `transformPageData` list.
Preserve internal links and dead-link checks.

## 7. Validate

Run the focused test or build first, then the repository quality gates:

```bash
pnpm build
pnpm typecheck
pnpm lint
pnpm test
pnpm format:check
pnpm audit --prod
pnpm docs:build
pnpm --filter @convui/docs typecheck
pnpm dev:smoke
```

`pnpm dev:smoke` starts the unified dev stack (`pnpm dev`), checks the playground
and compiled docs pages through the `:5173` proxy, then stops the stack and waits
for it to exit. It needs ports 5173 and 5174 free: stop any running `pnpm dev`
first, otherwise the smoke test fails instead of testing the old servers. It exits
non-zero on any failed check, when a dev server exits early, or when a server is
still listening after shutdown.

When browser tooling is available, validate at 320, 768, 1280 and 1600 px in
Light and Dark. Check navigation, playground controls, snippets, copy buttons,
focus, keyboard interaction and horizontal overflow.
