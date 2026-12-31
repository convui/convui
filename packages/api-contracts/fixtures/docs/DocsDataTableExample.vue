<script setup lang="ts">
import { DataTable } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const block: CustomBlock = {
  id: 'blk_dt_1',
  type: 'custom',
  data: {
    name: 'data-table',
    payload: {
      title: 'Open tasks',
      columns: ['Task', 'Due', 'Status'],
      rows: [
        ['API review', 'Jan 04', 'Ready'],
        ['Design QA', 'Jan 07', 'In review'],
      ],
      statusTokens: { Ready: 'success', 'In review': 'warning' },
    },
  },
}
</script>

<template>
  <DataTable :block="block" />
</template>
