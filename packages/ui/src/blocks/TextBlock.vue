<script setup lang="ts">
import type { TextBlock } from '@convui/protocol'

defineProps<{
  block: TextBlock
}>()
</script>

<template>
  <div class="convui-block convui-block-text" :data-block-id="block.id" data-block-type="text">
    {{ block.data.content }}
  </div>
</template>
