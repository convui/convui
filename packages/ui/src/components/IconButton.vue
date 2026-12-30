<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'ghost' | 'outline' | 'solid'
    size?: 'sm' | 'md' | 'lg'
    disabled?: boolean
    label: string
  }>(),
  {
    variant: 'ghost',
    size: 'md',
    disabled: false,
  },
)
</script>

<template>
  <button
    type="button"
    class="convui-icon-button"
    :class="[`convui-icon-button--${variant}`, `convui-icon-button--${size}`]"
    :disabled="disabled"
    :aria-label="label"
  >
    <slot />
  </button>
</template>
