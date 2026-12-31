<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: CustomBlock
}>()

/** Default preview only; hosts should provide a named slot renderer. Cap length for rails. */
const PREVIEW_MAX = 2048

const preview = computed(() => {
  let raw: string
  try {
    raw = JSON.stringify(props.block.data.payload, null, 2)
  } catch {
    raw = String(props.block.data.payload)
  }
  if (raw.length <= PREVIEW_MAX) return raw
  return `${raw.slice(0, PREVIEW_MAX)}\n…`
})
</script>

<template>
  <div
    class="convui-block convui-block-custom"
    :data-block-id="block.id"
    data-block-type="custom"
    :data-custom-name="block.data.name"
  >
    <slot :block="block" :payload="block.data.payload">
      <p class="convui-block-custom__name">custom:{{ block.data.name }}</p>
      <pre class="convui-block-custom__preview">{{ preview }}</pre>
    </slot>
  </div>
</template>
