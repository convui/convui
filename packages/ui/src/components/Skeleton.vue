<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    /** Number of placeholder lines (default 3; clamped to 1–50). */
    lines?: number
    /** Adds a shorter heading bar above the lines. */
    title?: boolean
    /** Accessible name of the loading region. */
    label?: string
    /** Opacity pulse (1800ms). Always off under `prefers-reduced-motion`. */
    animated?: boolean
  }>(),
  {
    lines: 3,
    title: false,
    label: 'Loading content',
    animated: true,
  },
)

const MAX_LINES = 50
const count = computed(() => {
  const value = Number.isFinite(props.lines) ? Math.floor(props.lines) : 3
  return Math.min(MAX_LINES, Math.max(1, value))
})
</script>

<template>
  <div
    class="convui-skeleton"
    :class="{ 'convui-skeleton--static': !animated }"
    role="status"
    aria-busy="true"
    :aria-label="label"
  >
    <span v-if="title" class="convui-skeleton__title" aria-hidden="true" />
    <span
      v-for="line in count"
      :key="line"
      class="convui-skeleton__line"
      :class="{ 'convui-skeleton__line--short': count > 1 && line === count }"
      aria-hidden="true"
    />
  </div>
</template>
