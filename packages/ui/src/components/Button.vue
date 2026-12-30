<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
    size?: 'sm' | 'md'
    state?: 'default' | 'focus' | 'disabled' | 'loading'
    disabled?: boolean
    type?: 'button' | 'submit' | 'reset'
    loadingLabel?: string
  }>(),
  {
    variant: 'primary',
    size: 'md',
    state: 'default',
    disabled: false,
    type: 'button',
    loadingLabel: 'Loading',
  },
)
</script>

<template>
  <button
    class="convui-button"
    :class="[`convui-button--${variant}`, `convui-button--${size}`, `convui-button--${state}`]"
    :disabled="disabled || state === 'disabled' || state === 'loading'"
    :aria-busy="state === 'loading' ? 'true' : undefined"
    :type="type"
  >
    <span v-if="state === 'loading'" class="convui-button__spinner" aria-hidden="true" />
    <slot v-if="state !== 'loading'" />
    <span v-else>{{ loadingLabel }}</span>
  </button>
</template>
