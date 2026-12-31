# Design Tokens

Search by variable name or filter by category. Light and Dark values come from the browser after the page loads. Source expressions show aliases and derived roles. Component hooks get their fallback when there is one unambiguous fallback in the styles. Refresh values after changing CSS in DevTools.

<FoundationsExplorer />

## Token architecture

Tokens are organized in three layers:

1. **Primitive tokens** — the raw Ardósia palette (`--convui-color-*`), in
   `themes/primitives.css`. Every hex value of the bundled themes lives there once.
2. **Semantic tokens** — roles such as `--convui-primary` or `--convui-danger-surface`,
   mapped to primitives per theme in `themes/default.css` (light) and `themes/dark.css`.
   `default.css` also carries the theme-independent foundations (typography, spacing,
   geometry, elevation, motion, sizing).
3. **Component tokens** — optional hooks that a component reads with a semantic
   fallback, for example `var(--convui-button-danger-background, var(--convui-danger))`.
   They are not declared by default, so a semantic override anywhere in the tree still
   reaches the component.

Components only read semantic and component tokens, never primitives.

| Entrypoint | Contents |
| --- | --- |
| `@convui/ui/style.css` | Primitives, light and dark tokens, component styles |
| `@convui/ui/themes/default.css` | Primitives + light roles + shared foundations |
| `@convui/ui/themes/dark.css` | Primitives + dark color roles and elevation |
| `@convui/ui/themes/primitives.css` | Ardósia palette only, for custom themes |
| `@convui/ui/fonts.css` / `fonts-static.css` | Convui Organic, variable or static weights (optional) |

Themes are scoped: tokens exist only under `.convui-theme` (never `:root`), so several
themes can coexist in one page and nothing leaks into the host application. The markup
is the same on the server and the client, so the themes are SSR-safe.

```ts
import { themeClassNames } from '@convui/ui'

themeClassNames('default') // 'convui-theme convui-theme--default'
themeClassNames('dark') // 'convui-theme convui-theme--dark'
```

Use a theme root to [override a semantic role](./themes#customizing-tokens) or set a component hook to customize one component family.
