<script setup lang="ts">
withDefaults(
  defineProps<{
    label?: string
  }>(),
  {
    label: 'Assistant is responding',
  },
)
</script>

<template>
  <div
    class="convui-streaming"
    role="status"
    aria-live="polite"
    aria-busy="true"
    data-convui-streaming
  >
    <span class="convui-streaming__dots" aria-hidden="true">
      <span class="convui-streaming__dot" />
      <span class="convui-streaming__dot" />
      <span class="convui-streaming__dot" />
    </span>
    <span>{{ label }}</span>
  </div>
</template>
