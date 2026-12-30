<script setup lang="ts">
import type { TableBlock } from '@convui/protocol'

defineProps<{
  block: TableBlock
}>()

function cellText(cell: string | number | boolean | null): string {
  return cell === null ? '' : String(cell)
}
</script>

<template>
  <div
    class="convui-block convui-block-table-wrap"
    :data-block-id="block.id"
    data-block-type="table"
  >
    <table class="convui-block-table">
      <thead>
        <tr>
          <th v-for="(col, index) in block.data.columns" :key="index" scope="col">
            {{ col }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, rowIndex) in block.data.rows" :key="rowIndex">
          <td v-for="(cell, cellIndex) in row" :key="cellIndex">
            {{ cellText(cell) }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
