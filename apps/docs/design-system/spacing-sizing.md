# Spacing & Sizing

<script setup>
import { Button, TextField } from '@convui/ui'
</script>

## Spacing

<div class="convui-demo convui-theme convui-theme--default vp-raw">
  <div class="convui-scale">
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-1)"></span>space-1</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-2)"></span>space-2</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-3)"></span>space-3</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-4)"></span>space-4</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-5)"></span>space-5</span>
    <span class="convui-scale__item"><span class="convui-scale__bar" style="width: var(--convui-space-6)"></span>space-6</span>
  </div>
</div>

| `--convui-space-6` | `2rem` (32px) |

## Control heights

Use `--convui-control-height` for a standard target and `--convui-control-height-sm` for compact controls. Keep targets separate enough to avoid accidental activation. Set form rows to a shared gap and align grouped actions with the field edge.

<ThemeCompare direction="column">
  <TextField label="Workspace name" />
  <div class="convui-demo__row">
    <Button>Save</Button>
    <Button size="sm" variant="secondary">Cancel</Button>
  </div>
</ThemeCompare>

See **Spacing & sizing** in [Design Tokens](./design-tokens) for resolved values.
