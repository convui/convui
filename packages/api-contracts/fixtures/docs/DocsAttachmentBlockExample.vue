<script setup lang="ts">
import { AttachmentBlock } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_att_1',
  type: 'custom',
  data: {
    name: 'attachment',
    payload: {
      state: 'ready',
      items: [{ id: 'f1', name: 'brief.pdf', sizeLabel: '420 KB' }],
    },
  },
}
</script>

<template>
  <AttachmentBlock :block="block" @remove="(id) => {}" @retry="() => {}" />
</template>
