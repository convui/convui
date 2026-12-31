# Theming

`@convui/ui` uses semantic CSS variables under `.convui-theme`. Apply the theme class on a scoped root (for example the `Conversation` root) instead of requiring a global document theme.

## Light and dark

```ts
import { themeClassNames } from '@convui/ui'

themeClassNames('default') // light Ardósia
themeClassNames('dark') // dark Ardósia
```

Tokens come in three layers — primitive (`--convui-color-*`), semantic (roles such as
`--convui-primary`) and optional component tokens. The full inventory, type scale,
spacing, geometry, elevation, motion, interaction states, contrast results and custom
theme examples are on [Foundations · Themes](../design-system/themes).

The values of every token, in both themes, are read live from `@convui/ui` on
[Foundations · Design tokens](../design-system/design-tokens) and the role swatches on
[Foundations · Colors](../design-system/colors). This guide does not copy them, so it
cannot drift from the shipped themes.

`--convui-border` is decorative (separators, cards, menus). `--convui-control-border` is
the outline of interactive controls (inputs, checkbox and radio controls, outline and
secondary buttons) and keeps at least 3:1 against the surfaces those controls sit on.

`--convui-focus` and `--convui-message-outgoing-background` follow `--convui-primary`, so
overriding the primary color also moves the focus ring and the user's message bubble.

## Typography

UI copy uses **Convui Organic** (variable, weights 100–800, SIL OFL 1.1). The font files
ship with `@convui/ui`, but importing the package does **not** load them: import the font
stylesheet yourself, next to the component styles. Without it, text falls back to the
system font stack.

```ts
import '@convui/ui/style.css' // components + themes
import '@convui/ui/fonts.css' // Convui Organic (variable) — required for the brand font
// or: import '@convui/ui/fonts-static.css' // static 400 / 500 / 600 faces
```

Code uses **IBM Plex Mono** when it is installed or loaded by the host; it is not bundled,
so code falls back to the system monospace stack otherwise.

## Customization

Override tokens on the element that carries `.convui-theme` (tokens resolve there, so
aliases and components inside follow the override):

```css
.my-app.convui-theme {
  --convui-primary: #1f4b7a;
  --convui-radius-md: 0.75rem;
}
```

The light (`.convui-theme`) and dark (`.convui-theme--dark`) theme selectors both have
the specificity of one class, so an override such as `.my-app.convui-theme` wins in both
themes regardless of the order in which your stylesheet and `@convui/ui` load.
`@convui/ui/themes/dark.css` imports `default.css`, so it is a complete theme on its own.

No Tailwind requirement. Styles stay on CSS variables and `.convui-*` classes.
