# IconButton

Icon-only action. Requires an accessible `label`. Sizes map to Figma 32 / 40 / 48 px (`sm` / `md` / `lg`). Variants: ghost, outline, solid.

<script setup>
import { Icon, IconButton } from '@convui/ui'
</script>

<DemoFrame title="Variants">
  <div class="convui-demo__row">
    <IconButton label="Ghost" variant="ghost"><Icon name="copy" /></IconButton>
    <IconButton label="Outline" variant="outline"><Icon name="copy" /></IconButton>
    <IconButton label="Solid" variant="solid"><Icon name="send" /></IconButton>
    <IconButton label="Disabled" variant="outline" disabled><Icon name="copy" /></IconButton>
    <IconButton label="Solid disabled" variant="solid" disabled><Icon name="send" /></IconButton>
  </div>
</DemoFrame>

<DemoFrame title="Sizes">
  <div class="convui-demo__row">
    <IconButton label="32" variant="outline" size="sm"><Icon name="copy" size="sm" /></IconButton>
    <IconButton label="40" variant="outline" size="md"><Icon name="copy" /></IconButton>
    <IconButton label="48" variant="outline" size="lg"><Icon name="copy" size="lg" /></IconButton>
  </div>
</DemoFrame>

```vue
<IconButton label="Copy" variant="outline">
  <Icon name="copy" />
</IconButton>
```
