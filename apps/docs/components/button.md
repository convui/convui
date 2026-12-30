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
