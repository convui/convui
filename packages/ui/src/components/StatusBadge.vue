<script setup lang="ts">
withDefaults(
  defineProps<{
    status?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
  }>(),
  {
    status: 'neutral',
  },
)
</script>

<template>
  <span class="convui-status-badge" :class="`convui-status-badge--${status}`">
    <slot />
  </span>
</template>
