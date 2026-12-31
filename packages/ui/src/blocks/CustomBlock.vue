<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    block: CustomBlock
    /**
     * Development aid: show the block name and a JSON preview of the payload. Off by
     * default, so end users never see raw model payloads for an unregistered block.
     */
    showPreview?: boolean
    /** Text shown instead of the preview when no renderer is registered. */
    fallbackLabel?: string
  }>(),
  {
    showPreview: false,
    fallbackLabel: 'This content can’t be displayed.',
  },
)

/** Preview length cap for narrow rails. */
const PREVIEW_MAX = 2048

const preview = computed(() => {
  if (!props.showPreview) return ''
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
      <template v-if="showPreview">
        <p class="convui-block-custom__name">custom:{{ block.data.name }}</p>
        <pre class="convui-block-custom__preview">{{ preview }}</pre>
      </template>
      <p v-else class="convui-block-custom__fallback" data-custom-fallback>{{ fallbackLabel }}</p>
    </slot>
  </div>
</template>
