<script setup lang="ts">
import type { TableBlock } from '@convui/protocol'

import TableGrid from './TableGrid.vue'

defineProps<{
  block: TableBlock
}>()
</script>

<template>
  <div
    class="convui-block convui-block-table-wrap"
    :data-block-id="block.id"
    data-block-type="table"
  >
    <TableGrid :columns="block.data.columns" :rows="block.data.rows" />
  </div>
</template>
