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
contrast is checked against both theme surfaces (see [Contrast](./accessibility#contrast)).

### Feedback

<TokenSwatches :tokens="['success', 'success-surface', 'warning', 'warning-surface', 'danger', 'danger-surface', 'danger-hover']" :pairs="{ danger: 'danger-foreground', 'danger-hover': 'danger-foreground', 'success-surface': 'success', 'warning-surface': 'warning', 'danger-surface': 'danger' }" />


Use `--convui-danger-foreground` for text and icons on a solid danger fill. Feedback
surfaces (`*-surface`) carry the matching feedback color as text.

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
| Focus-visible | `--convui-focus` at `--convui-focus-ring-width` (2px); never removed without a replacement |
| Disabled | `disabled-surface` + `disabled-foreground`, plus `cursor: not-allowed` |
| Loading | `aria-busy="true"`, `loading-foreground`, a spinner or skeleton (see [Motion](./motion)) |
| Selected | `selected-surface` / `selected-foreground`, with `selected-indicator` for checks and marks |
| Invalid | `invalid-border` + `invalid-foreground` message, optional `invalid-surface` |

The disabled foreground and fill maintain 4.68:1 contrast in each bundled theme. Disabled controls use a softer boundary and remain outside keyboard navigation when rendered as native disabled inputs or buttons.

## Palette

Primitive colors define the shared Ardósia palette. Use the copy controls to take names or values into a theme. See [Design Tokens](./design-tokens) for aliases and component hooks.

<FoundationsExplorer palette-only />
