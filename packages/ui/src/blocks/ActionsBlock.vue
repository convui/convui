<script setup lang="ts">
import type { ActionItem, ActionsBlock, ActionVariant } from '@convui/protocol'

import Button from '../components/Button.vue'

defineProps<{
  block: ActionsBlock
}>()

const emit = defineEmits<{
  action: [item: ActionItem]
}>()

function buttonVariant(variant: ActionVariant | undefined): ActionVariant {
  switch (variant) {
    case 'primary':
    case 'danger':
    case 'ghost':
    case 'secondary':
      return variant
    default:
      return 'secondary'
  }
}
</script>

<template>
  <div
    class="convui-block convui-block-actions"
    :data-block-id="block.id"
    data-block-type="actions"
  >
    <Button
      v-for="item in block.data.items"
      :key="item.id"
      :variant="buttonVariant(item.variant)"
      size="sm"
      :data-action-id="item.id"
      :data-variant="item.variant"
      :aria-label="item.label"
      @click="emit('action', item)"
    >
      {{ item.label }}
    </Button>
  </div>
</template>
