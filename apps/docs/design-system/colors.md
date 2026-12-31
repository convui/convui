# Colors

<script setup>
import { Button, StatusBadge, TextField } from '@convui/ui'
</script>

## Application

<ThemeCompare direction="column">
  <div class="convui-demo__row">
    <Button>Continue</Button>
    <Button disabled>Unavailable</Button>
    <StatusBadge status="success" icon>Saved</StatusBadge>
  </div>
  <TextField label="Email" placeholder="name@example.com" />
</ThemeCompare>

## Semantic colors

### Core roles

<TokenSwatches :tokens="['background', 'surface', 'foreground', 'muted', 'border', 'control-border', 'primary', 'accent', 'focus']" :pairs="{ primary: 'primary-foreground', accent: 'accent-foreground' }" />


`--convui-border` is for decorative separators and outlines (cards, menus, the
Selection row). `--convui-control-border` is the outline of interactive controls
(TextField, checkbox and radio controls, outline IconButton, secondary Button). Its
contrast is checked against both theme surfaces and the subtle hover fill (see
[Contrast](./accessibility#contrast)). The Composer follows the Figma Conversation V2
specimen and keeps the decorative `--convui-border` outline.

`--convui-focus` and `--convui-message-outgoing-background` are aliases of
`--convui-primary`: overriding the primary color moves both.

### Feedback

<TokenSwatches :tokens="['success', 'success-surface', 'warning', 'warning-surface', 'danger', 'danger-surface', 'danger-hover', 'danger-pressed']" :pairs="{ success: 'success-foreground', warning: 'warning-foreground', danger: 'danger-foreground', 'danger-hover': 'danger-foreground', 'danger-pressed': 'danger-foreground', 'success-surface': 'success', 'warning-surface': 'warning', 'danger-surface': 'danger' }" />


Use `--convui-danger-foreground`, `--convui-success-foreground` and
`--convui-warning-foreground` for text and icons on a solid feedback fill. Feedback
surfaces (`*-surface`) carry the matching feedback color as text.

`--convui-danger-hover` and `--convui-danger-pressed` are explicit palette steps (no
`color-mix`): in Light both darken the red; in Dark hover lightens and pressed darkens,
like the primary action. The Figma library has no destructive button, so these values are
a code decision pending a Figma specimen.

### Conversation

Used by [MessageBubble](../components/message-bubble) filled incoming / outgoing surfaces.

<TokenSwatches :tokens="['message-outgoing-background', 'message-incoming-background']" :pairs="{ 'message-outgoing-background': 'message-outgoing-foreground', 'message-incoming-background': 'message-incoming-foreground' }" />


## Interaction states

The Figma action matrix:

<TokenSwatches :tokens="['action-subtle-hover', 'action-subtle-pressed', 'action-solid-hover', 'action-solid-pressed', 'action-disabled-surface']" :pairs="{ 'action-subtle-hover': 'foreground', 'action-subtle-pressed': 'foreground', 'action-solid-hover': 'primary-foreground', 'action-solid-pressed': 'primary-foreground', 'action-disabled-surface': 'disabled-foreground' }" />


<TokenSwatches :tokens="['disabled-surface', 'disabled-foreground', 'disabled-border']" :pairs="{ 'disabled-surface': 'disabled-foreground' }" />


### Strategy

| State | How it is drawn |
| --- | --- |
| Default | Semantic role (`primary`, `surface`, …) |
| Hover | `action-subtle-hover` on subtle controls, `action-solid-hover` on solid ones, `danger-hover` on destructive ones |
| Pressed | `action-subtle-pressed`, `action-solid-pressed`, `danger-pressed` |
| Focus-visible | `--convui-focus` at `--convui-focus-ring-width` (2px): an inner border on fields and outline controls (TextField keeps the Figma 1px focus border, ≥ 3:1 on the field), plus an outer ring with a 2px gap on solid fills (primary and danger Button, solid IconButton) and on fields in an error state. Never removed without a replacement; forced-colors mode draws it as a `Highlight` outline |
| Disabled | `disabled-surface` + `disabled-foreground`, plus `cursor: not-allowed` |
| Loading | `aria-busy="true"`, `loading-foreground`, a spinner or skeleton (see [Motion](./motion)) |
| Selected | `selected-indicator` for checks, dots and marks. `selected-surface` / `selected-foreground` are reserved for selected rows and are not read by the bundled components yet (validate their contrast before you use them) |
| Invalid | `invalid-border` + `invalid-foreground` message, optional `invalid-surface` |

The disabled foreground and fill keep at least 4.5:1 contrast in each bundled theme (checked by the token tests). Disabled controls use a softer boundary and remain outside keyboard navigation when rendered as native disabled inputs or buttons.

## Palette

Primitive colors define the shared Ardósia palette. Use the copy controls to take names or values into a theme. See [Design Tokens](./design-tokens) for aliases and component hooks.

<FoundationsExplorer palette-only />
