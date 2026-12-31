<script setup lang="ts">
import { Chart } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_chart_1',
  type: 'custom',
  data: {
    name: 'chart',
    payload: {
      title: 'Weekly active seats',
      points: [
        { label: 'W1', value: 128 },
        { label: 'W2', value: 142 },
      ],
    },
  },
}
</script>

<template>
  <Chart :block="block" />
</template>
