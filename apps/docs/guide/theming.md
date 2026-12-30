# Theming

`@convui/ui` uses semantic CSS variables under `.convui-theme`. Apply the theme class on a scoped root (for example the `Conversation` root) instead of requiring a global document theme.

## Light and dark

```ts
import { themeClassNames } from '@convui/ui'

themeClassNames('default') // light Ardósia
themeClassNames('dark') // dark Ardósia
```

Values follow the Convui Figma Foundations file:

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-primary` | `#3c526d` | `#e6d699` |
| `--convui-background` | `#f2f1eb` | `#202a36` |
| `--convui-surface` | `#ffffff` | `#2a3645` |
| `--convui-foreground` | `#202a36` | `#f2f1eb` |
| `--convui-muted` | `#52606d` | `#b7c2cd` |
| `--convui-border` | `#d9dee0` | `#526273` |
| `--convui-accent` | `#e6d699` | `#8da5bf` |

## Typography

UI copy uses **Convui Organic** (variable, weights 100–800, SIL OFL 1.1), bundled with `@convui/ui`. Code samples prefer **IBM Plex Mono**.

```ts
import '@convui/ui' // includes fonts.css (variable)
// or: import '@convui/ui/fonts.css'
```

## Customization

Override tokens on any ancestor that carries `.convui-theme`:

```css
.my-app.convui-theme {
  --convui-primary: #1f4b7a;
  --convui-radius-md: 0.75rem;
}
```

No Tailwind requirement. Styles stay on CSS variables and `.convui-*` classes.
