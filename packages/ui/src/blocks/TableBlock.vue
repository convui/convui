<script setup lang="ts">
import type { TableBlock } from '@convui/protocol'

import TableGrid from './TableGrid.vue'

withDefaults(
  defineProps<{
    block: TableBlock
    /** Accessible name of the table and of its scrollable region (wire tables have no caption). */
    label?: string
  }>(),
  { label: 'Table' },
)
</script>

<template>
  <!-- Focusable region: a wide table scrolls horizontally, also with the keyboard. -->
  <div
    class="convui-block convui-block-table-wrap convui-scroll-region"
    :data-block-id="block.id"
    data-block-type="table"
    role="region"
    :aria-label="label"
    tabindex="0"
  >
    <TableGrid :columns="block.data.columns" :rows="block.data.rows" :aria-label="label" />
  </div>
</template>
