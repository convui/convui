<script setup lang="ts">
import type { FallbackBlock } from '@convui/protocol'

defineProps<{
  block: FallbackBlock
}>()
</script>

<template>
  <div
    class="convui-block convui-block-fallback"
    :data-block-id="block.id"
    data-block-type="fallback"
    role="alert"
  >
    <span class="convui-block-fallback__reason" data-fallback-reason>
      {{ block.data.reason }}
    </span>
    <span v-if="block.data.message" data-fallback-message>
      {{ ' — ' + block.data.message }}
    </span>
  </div>
</template>
