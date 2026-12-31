<script setup lang="ts">
import { computed, ref } from 'vue'
import { Choice } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const selected = ref<string[]>(['defaults'])

// The payload follows the host state: the component never keeps its own selection.
const block = computed<CustomBlock>(() => ({
  id: 'blk_choice_1',
  type: 'custom',
  data: {
    name: 'choice',
    payload: {
      title: 'How should we proceed?',
      mode: 'single',
      options: [
        {
          id: 'defaults',
          label: 'Continue with defaults',
          description: 'Uses the recommended plan and starts immediately.',
        },
        {
          id: 'customize',
          label: 'Customize settings',
          description: 'Review channels, roles, and notifications first.',
        },
      ],
      selected: selected.value,
    },
  },
}))

function onSelected(ids: string[]): void {
  selected.value = ids
}
</script>

<template>
  <Choice :block="block" @update:selected="onSelected" />
</template>
