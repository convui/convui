# Button

Primary and secondary actions with default, focus, disabled, and loading states — matching Figma `Primitives / Button`.

<script setup>
import { Button } from '@convui/ui'
</script>

<DemoFrame title="Primary">
  <div class="convui-demo__row">
    <Button>Continue</Button>
    <Button state="focus">Focus</Button>
    <Button state="disabled">Disabled</Button>
    <Button state="loading" loading-label="Loading">Loading</Button>
  </div>
</DemoFrame>

<DemoFrame title="Secondary">
  <div class="convui-demo__row">
    <Button variant="secondary">Continue</Button>
    <Button variant="secondary" state="focus">Focus</Button>
    <Button variant="secondary" state="disabled">Disabled</Button>
    <Button variant="secondary" state="loading" loading-label="Loading">Loading</Button>
  </div>
</DemoFrame>

```vue
<script setup>
import { Button } from '@convui/ui'
</script>

<template>
  <Button>Continue</Button>
  <Button variant="secondary">Continue</Button>
  <Button state="loading" loading-label="Loading">Loading</Button>
</template>
```

## Props

| Prop | Type | Default |
| --- | --- | --- |
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | `'primary'` |
| `size` | `'sm' \| 'md'` | `'md'` |
| `state` | `'default' \| 'focus' \| 'disabled' \| 'loading'` | `'default'` |
| `disabled` | `boolean` | `false` |
| `loadingLabel` | `string` | `'Loading'` |

## Loading

While `state="loading"` the button shows a spinner and `loadingLabel`. The default slot
stays in the layout, hidden with `visibility: hidden` (and therefore out of the
accessibility tree), so the button keeps the width of the wider of the two contents and
does not resize when loading starts or ends. The spinner turns once every
`--convui-duration-spinner` (900ms) with linear easing; under `prefers-reduced-motion`
it stops and stays visible as an open ring. See [Foundations · Motion](../design-system/foundations#motion).

## Destructive variant

`variant="danger"` reads `--convui-danger` for the fill and `--convui-danger-foreground`
for text, so it keeps AA contrast in both themes (dark: `#202a36` on `#f4a7a1`).
Hover and pressed use `--convui-danger-hover` / `--convui-danger-pressed`. Optional
component tokens `--convui-button-danger-background`, `--convui-button-danger-foreground`,
`--convui-button-danger-hover` and `--convui-button-danger-pressed` override only this
variant.
