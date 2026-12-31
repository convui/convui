<script setup lang="ts">
import { EntityCard } from '@convui/ui'
import type { ActionItem, CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_entity_1',
  type: 'custom',
  data: {
    name: 'entity-card',
    payload: {
      kind: 'project',
      title: 'Website redesign',
      fields: [{ label: 'Owner', value: 'Design team' }],
      action: { id: 'open_project', label: 'Open project' },
    },
  },
}

const emit = defineEmits<{ request: [actionId: string] }>()

function onAction(item: ActionItem): void {
  // Parent: runAction({ actionId, … }) — clicking is not authorization.
  emit('request', item.id)
}
</script>

<template>
  <EntityCard :block="block" @action="onAction" />
</template>
