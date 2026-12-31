# Borders & Radius

<div class="convui-demo convui-theme convui-theme--default vp-raw">
  <div class="convui-scale">
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-sm)"></span>radius-sm</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-md)"></span>radius-md</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-lg)"></span>radius-lg</span>
    <span class="convui-scale__item"><span class="convui-scale__box" style="border-radius: var(--convui-radius-xl)"></span>radius-xl</span>
  </div>
</div>

| `--convui-control-height-sm` | `2.25rem` (36px) | Compact controls |

## Outlines

Use `--convui-border` for separators and decorative edges. Use `--convui-control-border` when a control relies on its outline to be identifiable. `--convui-border-width` sets the shared stroke and `--convui-focus-ring-width` sets the keyboard focus indicator.

<TokenSwatches :tokens="['border', 'control-border', 'focus']" />

Use smaller corners on marks and controls, larger corners on contained surfaces. The **Borders & radius** category in [Design Tokens](./design-tokens) lists resolved dimensions.
