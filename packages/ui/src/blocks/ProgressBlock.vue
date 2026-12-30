<script setup lang="ts">
import type { ProgressBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: ProgressBlock
}>()

const indeterminate = computed(() => props.block.data.indeterminate === true)
const value = computed(() => props.block.data.value)
const label = computed(
  () => props.block.data.label ?? (indeterminate.value ? 'In progress' : `${value.value}%`),
)
</script>

<template>
  <div
    class="convui-block convui-block-progress"
    :data-block-id="block.id"
    data-block-type="progress"
    role="progressbar"
    :aria-valuenow="indeterminate ? undefined : value"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="label"
  >
    <div class="convui-block-progress__label">{{ label }}</div>
    <div class="convui-block-progress__track">
      <div
        class="convui-block-progress__bar"
        :class="{ 'convui-block-progress__bar--indeterminate': indeterminate }"
        :style="indeterminate ? undefined : { width: `${value}%` }"
      />
    </div>
  </div>
</template>
