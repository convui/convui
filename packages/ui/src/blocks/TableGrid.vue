<script setup lang="ts">
/** Internal: table semantics and base styles shared by TableBlock and DataTable. */
import type { TableCell } from '@convui/protocol'

const props = defineProps<{
  columns: readonly string[]
  rows: readonly (readonly TableCell[])[]
  caption?: string
  /** Status tone by exact cell text. */
  statusTokens?: Readonly<Record<string, string>>
}>()

function cellText(cell: TableCell): string {
  return cell === null ? '' : String(cell)
}

/** Own keys only: a cell reading "constructor" has no tone. */
function statusToken(cell: TableCell): string | undefined {
  const text = cellText(cell)
  return props.statusTokens && Object.hasOwn(props.statusTokens, text)
    ? props.statusTokens[text]
    : undefined
}
</script>

<template>
  <table class="convui-block-table">
    <caption v-if="caption">
      {{
        caption
      }}
    </caption>
    <thead>
      <tr>
        <th v-for="(col, index) in columns" :key="index" scope="col">
          {{ col }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="(row, rowIndex) in rows" :key="rowIndex">
        <td v-for="(cell, cellIndex) in row" :key="cellIndex" :data-status="statusToken(cell)">
          {{ cellText(cell) }}
        </td>
      </tr>
    </tbody>
  </table>
</template>
