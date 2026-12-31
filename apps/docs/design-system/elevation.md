# Elevation

<script setup>
import { Button, Menu, Tooltip } from '@convui/ui'
const items = [{ label: 'Copy link', value: 'copy', icon: 'copy' }]
</script>

<ThemeCompare direction="column">
  <div class="convui-elevation-sample">Level 0 · Flat surface</div>
  <div class="convui-elevation-sample" style="box-shadow: var(--convui-shadow-sm)">Level 1 · Raised surface</div>
  <Menu :items="items" label="Level 2 menu" />
  <Tooltip text="Level 2 shadow on a floating layer">
    <Button variant="secondary">Show tooltip</Button>
  </Tooltip>
</ThemeCompare>

Use level 0 for ordinary layout, `--convui-shadow-sm` for raised controls and `--convui-shadow-md` for overlays such as Menu and Tooltip. Keep elevation sparse so overlays remain distinguishable from content. A Menu participates in the stacking context chosen by its host. Tooltip uses `--convui-tooltip-z-index` with its local CSS fallback. Coordinate future overlays with the host's layer order and keep focus indicators visible. See [Design Tokens](./design-tokens) for shadow values.
