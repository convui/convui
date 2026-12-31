<script setup lang="ts">
/** Stand-in for the lazily loaded component of the custom-blocks guide. */
import type { CustomBlock } from '@convui/protocol'

defineProps<{ block: CustomBlock }>()
defineEmits<{ interaction: [draft: { intent: string; payload?: unknown }] }>()
</script>

<template>
  <div>{{ block.data.name }}</div>
</template>
