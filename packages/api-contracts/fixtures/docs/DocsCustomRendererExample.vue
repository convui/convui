<script setup lang="ts">
import { CustomRenderer } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_cr_1',
  type: 'custom',
  data: {
    name: 'custom-renderer',
    payload: {
      title: 'Host extension',
      name: 'invoice-preview',
      description: 'Awaiting host renderer.',
    },
  },
}
</script>

<template>
  <CustomRenderer :block="block" />
</template>
