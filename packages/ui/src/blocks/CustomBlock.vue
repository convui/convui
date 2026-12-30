<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

const props = defineProps<{
  block: CustomBlock
}>()

const preview = computed(() => {
  try {
    return JSON.stringify(props.block.data.payload, null, 2)
  } catch {
    return String(props.block.data.payload)
  }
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
