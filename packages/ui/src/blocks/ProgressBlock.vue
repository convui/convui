<script setup lang="ts">
import type { ProgressBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: ProgressBlock
}>()

/** Finite values clamped 0–100; non-finite treated as indeterminate (no NaN% widths). */
function normalizeProgress(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.max(0, Math.min(100, value))
}

const clamped = computed(() => normalizeProgress(props.block.data.value))
const indeterminate = computed(
  () => props.block.data.indeterminate === true || clamped.value === null,
)
const ariaValue = computed(() =>
  indeterminate.value || clamped.value === null ? undefined : Math.round(clamped.value),
)
const barStyle = computed(() =>
  indeterminate.value || clamped.value === null ? undefined : { width: `${clamped.value}%` },
)
const label = computed(() => {
  if (props.block.data.label) return props.block.data.label
  if (indeterminate.value || clamped.value === null) return 'In progress'
  return `${Math.round(clamped.value)}%`
})
</script>

<template>
  <div
    class="convui-block convui-block-progress"
    :data-block-id="block.id"
    data-block-type="progress"
    role="progressbar"
    :aria-valuenow="ariaValue"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label"
  >
    <div class="convui-block-progress__label">{{ label }}</div>
    <div class="convui-block-progress__track">
      <div
        class="convui-block-progress__bar"
        :class="{ 'convui-block-progress__bar--indeterminate': indeterminate }"
        :style="barStyle"
      />
    </div>
  </div>
</template>
