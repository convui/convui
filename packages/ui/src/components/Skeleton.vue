<script setup lang="ts">
withDefaults(
  defineProps<{
    lines?: number
  }>(),
  {
    lines: 3,
  },
)
</script>

<template>
  <div class="convui-skeleton" role="status" aria-label="Loading content">
    <span
      v-for="line in lines"
      :key="line"
      class="convui-skeleton__line"
      :class="{ 'convui-skeleton__line--short': line === lines }"
    />
  </div>
</template>
