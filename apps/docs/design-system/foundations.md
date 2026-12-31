# Foundations

<script setup>
import { Button, Skeleton, StreamingIndicator } from '@convui/ui'
</script>

The Convui design system foundations: color, typography, spacing, geometry, elevation,
motion and interaction states. Values follow the approved
[Convui Figma](https://www.figma.com/design/MMYoDpiB66LrdHQQx928D4) Foundations (Ardósia
palette, Convui Organic, IBM Plex Mono, Light and Dark themes).

Everything here is a CSS custom property in the `--convui-*` namespace, shipped by
`@convui/ui`. No Tailwind, Sass or token library is required, and `@convui/core` has no
visual dependency on any of it.

The swatches on this page are painted by the real tokens inside real `.convui-theme`
roots, and the values next to them are read from the browser after load.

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

## Token explorer

Every `--convui-*` token shipped by `@convui/ui`, read from the theme files and resolved
in real Light and Dark roots side by side. Filter by name, re-read after overriding a
token in your browser's devtools, and try the motion specimens. This explorer replaced the
Playground's former foundations tab: the documentation is the official Convui catalog.

<FoundationsExplorer />

## Palette

Primitive tokens (`themes/primitives.css`). The Figma file defines the semantic roles;
the primitive names below group those approved values by hue.

| Primitive | Value |
| --- | --- |
| `--convui-color-white` | `#ffffff` |
| `--convui-color-ardosia-100` | `#e9edf1` |
| `--convui-color-ardosia-200` | `#d6dee5` |
| `--convui-color-ardosia-400` | `#8da5bf` |
| `--convui-color-ardosia-600` | `#3c526d` |
| `--convui-color-ardosia-700` | `#30465e` |
| `--convui-color-ardosia-800` | `#283c51` |
| `--convui-color-graphite-50` | `#e7e9eb` |
| `--convui-color-graphite-100` | `#d9dee0` |
| `--convui-color-graphite-300` | `#b7c2cd` |
| `--convui-color-graphite-400` | `#7a8794` |
| `--convui-color-graphite-450` | `#7d8e9f` |
| `--convui-color-graphite-500` | `#526273` |
| `--convui-color-graphite-600` | `#52606d` |
| `--convui-color-graphite-700` | `#485462` |
| `--convui-color-graphite-750` | `#394554` |
| `--convui-color-graphite-800` | `#38434f` |
| `--convui-color-graphite-850` | `#2a3645` |
| `--convui-color-graphite-900` | `#202a36` |
| `--convui-color-sand-50` | `#f2f1eb` |
| `--convui-color-sand-200` | `#f0e2b4` |
| `--convui-color-sand-300` | `#e6d699` |
| `--convui-color-sand-400` | `#d4c183` |
| `--convui-color-green-50` | `#e7f3ec` |
| `--convui-color-green-300` | `#9bd8be` |
| `--convui-color-green-700` | `#27624f` |
| `--convui-color-green-900` | `#243e37` |
| `--convui-color-amber-50` | `#f6edd5` |
| `--convui-color-amber-300` | `#f1d18b` |
| `--convui-color-amber-700` | `#785716` |
| `--convui-color-amber-900` | `#453c26` |
| `--convui-color-red-50` | `#f8e7e5` |
| `--convui-color-red-300` | `#f4a7a1` |
| `--convui-color-red-700` | `#9b3e39` |
| `--convui-color-red-900` | `#492d30` |

## Semantic colors

### Core roles

<TokenSwatches :tokens="['background', 'surface', 'foreground', 'muted', 'border', 'control-border', 'primary', 'accent', 'focus']" :pairs="{ primary: 'primary-foreground', accent: 'accent-foreground' }" />

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-background` | `#f2f1eb` | `#202a36` |
| `--convui-surface` | `#ffffff` | `#2a3645` |
| `--convui-foreground` | `#202a36` | `#f2f1eb` |
| `--convui-muted` | `#52606d` | `#b7c2cd` |
| `--convui-border` | `#d9dee0` | `#526273` |
| `--convui-control-border` | `#7a8794` | `#7d8e9f` |
| `--convui-primary` | `#3c526d` | `#e6d699` |
| `--convui-primary-foreground` | `#ffffff` | `#202a36` |
| `--convui-accent` | `#e6d699` | `#8da5bf` |
| `--convui-accent-foreground` | `#202a36` | `#202a36` |
| `--convui-focus` | `#3c526d` | `#e6d699` |

`--convui-border` is for decorative separators and outlines (cards, menus, the
Selection row). `--convui-control-border` is the outline of interactive controls
(TextField, checkbox and radio controls, outline IconButton, secondary Button). Its
value is a proposal under maintainer review (see [Contrast](#contrast)).

### Feedback

<TokenSwatches :tokens="['success', 'success-surface', 'warning', 'warning-surface', 'danger', 'danger-surface', 'danger-hover']" :pairs="{ danger: 'danger-foreground', 'danger-hover': 'danger-foreground', 'success-surface': 'success', 'warning-surface': 'warning', 'danger-surface': 'danger' }" />

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-success` | `#27624f` | `#9bd8be` |
| `--convui-success-surface` | `#e7f3ec` | `#243e37` |
| `--convui-warning` | `#785716` | `#f1d18b` |
| `--convui-warning-surface` | `#f6edd5` | `#453c26` |
| `--convui-danger` | `#9b3e39` | `#f4a7a1` |
| `--convui-danger-surface` | `#f8e7e5` | `#492d30` |
| `--convui-danger-foreground` | `#ffffff` | `#202a36` |
| `--convui-danger-hover` | derived: `danger` 88% + `foreground` | derived: `danger` 88% + `foreground` |
| `--convui-danger-pressed` | derived: `danger` 78% + `foreground` | derived: `danger` 78% + `foreground` |

Use `--convui-danger-foreground` for text and icons on a solid danger fill. Feedback
surfaces (`*-surface`) carry the matching feedback color as text.

### Conversation

Reserved for the upcoming MessageBubble; current message styles do not use them yet.

<TokenSwatches :tokens="['message-outgoing-background', 'message-incoming-background']" :pairs="{ 'message-outgoing-background': 'message-outgoing-foreground', 'message-incoming-background': 'message-incoming-foreground' }" />

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-message-outgoing-background` | `#3c526d` | `#e6d699` |
| `--convui-message-outgoing-foreground` | `#ffffff` | `#202a36` |
| `--convui-message-incoming-background` | `#e9edf1` | `#394554` |
| `--convui-message-incoming-foreground` | `#202a36` | `#f2f1eb` |

## Interaction states

The Figma action matrix:

<TokenSwatches :tokens="['action-subtle-hover', 'action-subtle-pressed', 'action-solid-hover', 'action-solid-pressed', 'action-disabled-surface']" :pairs="{ 'action-subtle-hover': 'foreground', 'action-subtle-pressed': 'foreground', 'action-solid-hover': 'primary-foreground', 'action-solid-pressed': 'primary-foreground', 'action-disabled-surface': 'disabled-foreground' }" />

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-action-subtle-hover` | `#e9edf1` | `#394554` |
| `--convui-action-subtle-pressed` | `#d6dee5` | `#485462` |
| `--convui-action-solid-hover` | `#30465e` | `#f0e2b4` |
| `--convui-action-solid-pressed` | `#283c51` | `#d4c183` |
| `--convui-action-disabled-surface` | `#e7e9eb` | `#38434f` |

State aliases give every component one vocabulary. They add no colors of their own:

| Token | Light | Dark |
| --- | --- | --- |
| `--convui-disabled-surface` | `#e7e9eb` | `#38434f` |
| `--convui-disabled-foreground` | `#52606d` | `#b7c2cd` |
| `--convui-disabled-border` | `#d9dee0` | `#526273` |
| `--convui-selected-surface` | `#d6dee5` | `#485462` |
| `--convui-selected-foreground` | `#202a36` | `#f2f1eb` |
| `--convui-selected-indicator` | `#3c526d` | `#e6d699` |
| `--convui-invalid-border` | `#9b3e39` | `#f4a7a1` |
| `--convui-invalid-foreground` | `#9b3e39` | `#f4a7a1` |
| `--convui-invalid-surface` | `#f8e7e5` | `#492d30` |
| `--convui-loading-foreground` | `#52606d` | `#b7c2cd` |
| `--convui-skeleton-surface` | `#d9dee0` | `#526273` |

### Strategy

| State | How it is drawn |
| --- | --- |
| Default | Semantic role (`primary`, `surface`, …) |
| Hover | `action-subtle-hover` on subtle controls, `action-solid-hover` on solid ones, `danger-hover` on destructive ones |
| Pressed | `action-subtle-pressed`, `action-solid-pressed`, `danger-pressed` |
| Focus-visible | `--convui-focus` at `--convui-focus-ring-width` (2px); never removed without a replacement |
| Disabled | `disabled-surface` + `disabled-foreground`, plus `cursor: not-allowed` |
| Loading | `aria-busy="true"`, `loading-foreground`, a spinner or skeleton (see [Motion](#motion)) |
| Selected | `selected-surface` / `selected-foreground`, with `selected-indicator` for checks and marks |
| Invalid | `invalid-border` + `invalid-foreground` message, optional `invalid-surface` |

States are explicit token colors. They do not rely on CSS filters, opacity or hardcoded
colors. Since the F04 Primitives phase every primitive draws its disabled state with the
`disabled-*` aliases (the shared `.convui-btn` and the Composer, outside this phase, still
use opacity).

## Typography

Convui Organic is the default UI face (SIL OFL 1.1, variable 100–800 plus static
weights 100–800, Latin with accents). IBM Plex Mono is used for code. Loading the fonts
is optional: without `fonts.css` the system fallbacks apply.

<div class="convui-demo convui-theme convui-theme--default">
  <div class="convui-type-specimen">
    <p style="font-size: var(--convui-font-size-display); line-height: var(--convui-line-height-display); font-weight: var(--convui-font-weight-display)">Display</p>
    <p style="font-size: var(--convui-font-size-h2); line-height: var(--convui-line-height-h2); font-weight: var(--convui-font-weight-h2)">H2 · Conversas viram interfaces</p>
    <p style="font-size: var(--convui-font-size-h3); line-height: var(--convui-line-height-h3); font-weight: var(--convui-font-weight-h3)">H3 · ação · conexão · ÇÃÕÉ</p>
    <p style="font-size: var(--convui-font-size-body); line-height: var(--convui-line-height-body); font-weight: var(--convui-font-weight-body)">Body · A protocol-first toolkit for conversational UI. Acentuação e caracteres internacionais.</p>
    <p style="font-size: var(--convui-font-size-small); line-height: var(--convui-line-height-small); font-weight: var(--convui-font-weight-small)">Small · Mock transport · 0123456789</p>
    <p style="font-family: var(--convui-font-mono); font-size: var(--convui-font-size-code); line-height: var(--convui-line-height-code); font-weight: var(--convui-font-weight-code)">Code · pnpm add @convui/ui</p>
    <p style="font-size: var(--convui-font-size-button); line-height: var(--convui-line-height-button); font-weight: var(--convui-font-weight-button)">Button · Continue</p>
    <p style="font-size: var(--convui-font-size-navigation); line-height: var(--convui-line-height-navigation); font-weight: var(--convui-font-weight-navigation)">Navigation · Docs · Components · Playground</p>
  </div>
</div>

| Style | Size | Line height | Weight | Tokens |
| --- | ---: | ---: | --- | --- |
| Display | 64px (`4rem`) | 70px | 600 | `--convui-font-size-display`, `--convui-line-height-display`, `--convui-font-weight-display` |
| H2 | 36px (`2.25rem`) | 42px | 600 | `--convui-font-size-h2`, … |
| H3 | 22px (`1.375rem`) | 28px | 600 | `--convui-font-size-h3`, … |
| Body | 17px (`1.0625rem`) | 26px | 400 | `--convui-font-size-body`, … |
| Small | 13px (`0.8125rem`) | 19px | 500 | `--convui-font-size-small`, … |
| Code | 14px (`0.875rem`) | 22px | 400 | `--convui-font-size-code`, … (with `--convui-font-mono`) |
| Button | 15px (`0.9375rem`) | 20px | 600 | `--convui-font-size-button`, … |
| Navigation | 15px (`0.9375rem`) | 22px | 500 | `--convui-font-size-navigation`, … |

Sizes are in `rem`, so they follow the user's browser font size. Line heights are
unitless ratios of the Figma values. Weights 400, 500 and 600 are all present in the
distributed variable font and as static files. Pre-F04 names stay available as aliases:
`--convui-font-size-sm` (Small), `--convui-font-size-md` (Body), `--convui-font-size-lg`
(H3), `--convui-line-height`, `--convui-line-height-sm`.

## Spacing

<div class="convui-demo convui-theme convui-theme--default">
  <div class="convui-scale">
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-1)"></span>space-1 · 4</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-2)"></span>space-2 · 8</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-3)"></span>space-3 · 12</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-4)"></span>space-4 · 16</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-5)"></span>space-5 · 24</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-6)"></span>space-6 · 32</span>
  </div>
</div>

| Token | Value |
| --- | --- |
| `--convui-space-1` | `0.25rem` (4px) |
| `--convui-space-2` | `0.5rem` (8px) |
| `--convui-space-3` | `0.75rem` (12px) |
| `--convui-space-4` | `1rem` (16px) |
| `--convui-space-5` | `1.5rem` (24px) |
| `--convui-space-6` | `2rem` (32px) |

## Geometry

<div class="convui-demo convui-theme convui-theme--default">
  <div class="convui-scale">
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-sm)"></span>radius-sm · 4</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-md)"></span>radius-md · 8</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-lg)"></span>radius-lg · 12</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-xl)"></span>radius-xl · 24</span>
  </div>
</div>

| Token | Value | Use |
| --- | --- | --- |
| `--convui-radius-sm` | `0.25rem` (4px) | Checkboxes, inline code, small marks |
| `--convui-radius-md` | `0.5rem` (8px) | Buttons, inputs, menus |
| `--convui-radius-lg` | `0.75rem` (12px) | Messages, composer, cards |
| `--convui-radius-xl` | `1.5rem` (24px) | Large containers only; not a default for controls |
| `--convui-border-width` | `1px` | All borders |
| `--convui-focus-ring-width` | `2px` | Focus indicator |
| `--convui-control-height` | `2.75rem` (44px) | Default control minimum height |
| `--convui-control-height-sm` | `2.25rem` (36px) | Compact controls |

## Elevation

Elevation stays discreet. Most surfaces are flat and separated by `--convui-border`.

| Level | Token | Light | Dark | Use |
| --- | --- | --- | --- | --- |
| 0 | none | flat + border | flat + border | Messages, cards, inputs |
| 1 | `--convui-shadow-sm` | `0 1px 2px rgb(32 42 54 / 0.06)` | `0 1px 2px rgb(0 0 0 / 0.35)` | Raised controls |
| 2 | `--convui-shadow-md` | `0 4px 12px rgb(32 42 54 / 0.08)` | `0 4px 12px rgb(0 0 0 / 0.45)` | Menus, tooltips, confirmations |

## Motion

Interface transitions and continuous animations have separate tokens.

| Token | Value | Use |
| --- | --- | --- |
| `--convui-duration-fast` | `120ms` | Hover, focus, color changes |
| `--convui-duration-normal` | `200ms` | Larger state changes, progress width |
| `--convui-duration-spinner` | `900ms` | One full spinner turn |
| `--convui-duration-skeleton` | `1800ms` | One full skeleton pulse |
| `--convui-duration-streaming` | `1200ms` | One streaming indicator cycle |
| `--convui-easing` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Interface transitions |
| `--convui-easing-linear` | `linear` | Spinner rotation |
| `--convui-easing-in-out` | `ease-in-out` | Skeleton and streaming |

<DemoFrame title="Continuous animations">
  <div class="convui-demo__row">
    <Button state="loading" loading-label="Saving">Save changes</Button>
    <Button variant="secondary" state="loading" loading-label="Loading">Continue</Button>
  </div>
  <StreamingIndicator />
  <Skeleton :lines="3" />
</DemoFrame>

- **Button loading** turns once every 900ms, linearly. The label stays in the layout
  (hidden) and alone decides the width; the spinner and loading label are laid over it,
  so the button keeps its width when loading starts or ends, even with a long loading
  label.
- **Skeleton** breathes in opacity only (1 → 0.6 → 1) over 1800ms, ease-in-out. It never
  moves or changes size.
- **StreamingIndicator** runs a 1200ms cycle. Each dot starts one sixth of a cycle after
  the previous one (200ms), with a small 2px lift.

### Reduced motion

Under `prefers-reduced-motion: reduce`, `--convui-duration-fast` and
`--convui-duration-normal` become `0ms`, so transitions are instant. Continuous
animations are switched off with `animation: none` instead of a 0ms duration (an
infinite animation with zero length would loop endlessly). Loading states stay
recognizable: the spinner rests as an open ring, skeleton lines stay solid, streaming
dots stay dimmed, and indeterminate progress shows a full, faded bar. No animation
library is used.

## Contrast

WCAG 2.x contrast ratios of the semantic pairs used by components (4.5:1 for text,
3:1 for focus indicators and control boundaries). These ratios are checked by the
`@convui/ui` test suite.

| Pair | Light | Dark |
| --- | ---: | ---: |
| `foreground` on `background` | 12.83:1 | 12.83:1 |
| `foreground` on `surface` | 14.52:1 | 10.84:1 |
| `muted` on `background` | 5.71:1 | 8.03:1 |
| `muted` on `surface` | 6.46:1 | 6.78:1 |
| `primary-foreground` on `primary` | 8.02:1 | 9.99:1 |
| `accent-foreground` on `accent` | 9.99:1 | 5.72:1 |
| `danger-foreground` on `danger` | 6.68:1 | 7.53:1 |
| `danger-foreground` on `danger-hover` | 7.46:1 | 8.04:1 |
| `success` on `success-surface` | 6.26:1 | 7.12:1 |
| `warning` on `warning-surface` | 5.67:1 | 7.38:1 |
| `danger` on `danger-surface` | 5.59:1 | 6.40:1 |
| `foreground` on `action-subtle-hover` | 12.34:1 | 8.62:1 |
| `primary-foreground` on `action-solid-hover` | 9.71:1 | 11.23:1 |
| `disabled-foreground` on `disabled-surface` | 5.30:1 | 5.57:1 |
| `message-outgoing-foreground` on `message-outgoing-background` | 8.02:1 | 9.99:1 |
| `message-incoming-foreground` on `message-incoming-background` | 12.34:1 | 8.62:1 |
| `focus` on `background` | 7.08:1 | 9.99:1 |
| `focus` on `surface` | 8.02:1 | 8.44:1 |
| `border` on `background` | 1.20:1 | 2.32:1 |
| `border` on `surface` | 1.36:1 | 1.96:1 |
| `control-border` on `background` | 3.24:1 | 4.32:1 |
| `control-border` on `surface` | 3.67:1 | 3.65:1 |

The destructive button in the dark theme used white text on `#f4a7a1` (1.93:1). It now
uses `--convui-danger-foreground` (`#202a36`, 7.53:1).

The approved `--convui-border` is a decorative color and stays below 3:1. Controls whose
outline is their boundary read `--convui-control-border` instead. The F04 Primitives
phase applies the proposed values (Light `#7a8794`, Dark `#7d8e9f`, both at least 3:1 on
background and surface) so they can be evaluated in the components. They are not
approved yet; reverting is one line per theme (`--convui-control-border:
var(--convui-border)`).

## Customizing tokens

Override semantic tokens on the element that carries `.convui-theme` (or on a class
combined with it). Tokens resolve on that element, so an override there reaches every
alias and component inside.

```css
/* Brand accent for one product area */
.support-chat.convui-theme {
  --convui-primary: #1f4b7a;
  --convui-action-solid-hover: #183c62;
  --convui-action-solid-pressed: #12304e;
  --convui-focus: #1f4b7a;
  --convui-radius-md: 0.375rem;
}
```

Override a component token to change one component only:

```css
.checkout .convui-theme {
  --convui-button-danger-background: #8a2f2a;
}
```

### Building a custom theme

Start from the primitives and map your own roles. A theme is a class used next to
`convui-theme`:

```css
@import '@convui/ui/themes/default.css';

.convui-theme.theme-ink {
  --convui-background: #fbfaf6;
  --convui-surface: var(--convui-color-white);
  --convui-foreground: var(--convui-color-graphite-900);
  --convui-primary: var(--convui-color-graphite-900);
  --convui-primary-foreground: var(--convui-color-sand-50);
  --convui-action-solid-hover: var(--convui-color-graphite-850);
  --convui-action-solid-pressed: var(--convui-color-graphite-800);
  --convui-focus: var(--convui-color-graphite-900);
}
```

```vue
<Conversation theme="default" class="theme-ink" />
```

To retheme everything that uses a primitive, override the primitive on the theme root:

```css
.convui-theme.brand-violet {
  --convui-color-ardosia-600: #4a3b6d;
}
```

Several themes can live on one page: each `.convui-theme` root resolves its own tokens,
and a dark root nested in a light one (or the reverse) is independent of its parent.
Check the contrast of any custom pair you introduce.
