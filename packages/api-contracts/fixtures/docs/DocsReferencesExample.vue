<script setup lang="ts">
import { References } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_refs_1',
  type: 'custom',
  data: {
    name: 'references',
    payload: {
      title: 'Sources',
      items: [
        {
          title: 'Convui Protocol overview',
          source: 'docs.convui.dev/protocol',
          url: 'https://docs.convui.dev/protocol',
        },
      ],
    },
  },
}
</script>

<template>
  <References :block="block" />
</template>
