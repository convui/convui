<script setup lang="ts">
import type { FallbackBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: FallbackBlock
}>()

/** Machine reasons → safe user-facing copy. Never dump raw payloads. */
const REASON_COPY: Record<string, string> = {
  invalid_or_unknown_block: 'This content could not be displayed.',
  unknown_type: 'This content type is not supported.',
}

const title = computed(
  () => REASON_COPY[props.block.data.reason] ?? 'This content could not be displayed.',
)

const detail = computed(() => {
  const message = props.block.data.message?.trim()
  return message || undefined
})
</script>

<template>
  <div
    class="convui-block convui-block-fallback"
    :data-block-id="block.id"
    data-block-type="fallback"
    role="alert"
  >
    <span
      class="convui-block-fallback__reason"
      data-fallback-reason
      :data-reason-code="block.data.reason"
    >
      {{ title }}
    </span>
    <span v-if="detail" data-fallback-message>
      {{ ' — ' + detail }}
    </span>
  </div>
</template>
