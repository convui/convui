<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import { parseGenerativePayload } from './parse'
import type { CustomRendererPayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: CustomRendererPayload
}>()

const payload = computed((): CustomRendererPayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('custom-renderer', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('custom-renderer', props.data)
    return result.ok ? result.data : null
  }
  return null
})

/** Safe mono preview only — never evaluate or execute payload content. */
const previewText = computed((): string | null => {
  const data = payload.value
  if (!data) return null
  if (data.preview) return data.preview
  if (data.name) {
    try {
      return JSON.stringify({ kind: data.name }, null, 2)
    } catch {
      return `{ "kind": ${JSON.stringify(data.name)} }`
    }
  }
  return null
})
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-custom-renderer"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="custom-renderer"
  >
    <template v-if="payload">
      <h3 class="convui-gblock-custom-renderer__title">
        {{ payload.title ?? 'Custom renderer' }}
      </h3>
      <p v-if="payload.description" class="convui-gblock-custom-renderer__desc">
        {{ payload.description }}
      </p>
      <pre v-if="previewText" class="convui-gblock-custom-renderer__preview" tabindex="0">{{
        previewText
      }}</pre>
      <p class="convui-gblock-custom-renderer__note">
        {{ payload.note ?? 'Render the registered component or a safe fallback when unsupported.' }}
      </p>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">
      Unable to display custom renderer shell.
    </p>
  </div>
</template>
