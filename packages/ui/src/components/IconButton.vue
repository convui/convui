<script setup lang="ts">
import { computed, onMounted, type VNodeChild } from 'vue'

import Icon, { type IconName } from './Icon.vue'

const props = withDefaults(
  defineProps<{
    variant?: 'ghost' | 'outline' | 'solid'
    /** 32 px (dense desktop), 40 px (default) or 48 px (touch). */
    size?: 'sm' | 'md' | 'lg'
    disabled?: boolean
    /** Required accessible name. A Tooltip may repeat it, never replace it. */
    label: string
    /** Bundled icon, sized to the button (16 / 20 / 24 px). The default slot wins. */
    icon?: IconName
    type?: 'button' | 'submit' | 'reset'
    /** Popup trigger state (e.g. a Menu): rendered as `aria-expanded`. */
    expanded?: boolean
    /** Kind of popup this control opens: rendered as `aria-haspopup`. */
    hasPopup?: 'menu' | 'listbox' | 'dialog' | boolean
    /** Id of the element this control opens or controls: `aria-controls`. */
    controls?: string
    /** Toggle buttons only: rendered as `aria-pressed`. */
    pressed?: boolean
  }>(),
  {
    variant: 'ghost',
    size: 'md',
    disabled: false,
    icon: undefined,
    type: 'button',
    expanded: undefined,
    hasPopup: undefined,
    controls: undefined,
    pressed: undefined,
  },
)

defineSlots<{
  /** Icon content (decorative; the accessible name comes from `label`). */
  default?: (props: Record<string, never>) => VNodeChild
}>()

const iconSize = computed(() => props.size)

onMounted(() => {
  if (!props.label.trim()) {
    console.warn('[convui] IconButton needs a non-empty `label` (its accessible name).')
  }
})
</script>

<template>
  <button
    :type="type"
    class="convui-icon-button"
    :class="[`convui-icon-button--${variant}`, `convui-icon-button--${size}`]"
    :disabled="disabled"
    :aria-label="label"
    :aria-expanded="expanded"
    :aria-haspopup="hasPopup"
    :aria-controls="controls"
    :aria-pressed="pressed"
  >
    <slot>
      <Icon v-if="icon" :name="icon" :size="iconSize" />
    </slot>
  </button>
</template>
