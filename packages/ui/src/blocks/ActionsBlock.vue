<script setup lang="ts">
import type { ActionItem, ActionsBlock, ActionVariant } from '@convui/protocol'

defineProps<{
  block: ActionsBlock
}>()

const emit = defineEmits<{
  action: [item: ActionItem]
}>()

function variantClass(variant: ActionVariant | undefined): string {
  switch (variant) {
    case 'primary':
      return 'convui-btn--primary'
    case 'danger':
      return 'convui-btn--danger'
    case 'ghost':
      return 'convui-btn--ghost'
    case 'secondary':
    default:
      return 'convui-btn--secondary'
  }
}
</script>

<template>
  <div
    class="convui-block convui-block-actions"
    :data-block-id="block.id"
    data-block-type="actions"
  >
    <button
      v-for="item in block.data.items"
      :key="item.id"
      type="button"
      class="convui-btn"
      :class="variantClass(item.variant)"
      :data-action-id="item.id"
      :data-variant="item.variant"
      :aria-label="item.label"
      @click="emit('action', item)"
    >
      {{ item.label }}
    </button>
  </div>
</template>
