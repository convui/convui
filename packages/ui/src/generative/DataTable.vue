<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import Button from '../components/Button.vue'
import { parseGenerativePayload } from './parse'
import type { DataTablePayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: DataTablePayload
}>()

const emit = defineEmits<{
  filter: [id?: string]
  sort: []
  next: []
}>()

const payload = computed((): DataTablePayload | null => {
  if (props.block) {
    const result = parseGenerativePayload('data-table', props.block.data.payload)
    return result.ok ? result.data : null
  }
  if (props.data) {
    const result = parseGenerativePayload('data-table', props.data)
    return result.ok ? result.data : null
  }
  return null
})

const showToolbar = computed(() => {
  const data = payload.value
  if (!data) return false
  return Boolean(data.filterLabel || data.sortLabel || (data.filters && data.filters.length))
})

function cellText(cell: string | number | boolean | null): string {
  return cell === null ? '' : String(cell)
}

function statusToken(cell: string | number | boolean | null): string | undefined {
  const tokens = payload.value?.statusTokens
  if (!tokens) return undefined
  const text = cellText(cell)
  return tokens[text]
}

function onFilterClick(id?: string) {
  if (id && id.toLowerCase().includes('sort')) {
    emit('sort')
    return
  }
  emit('filter', id)
}
</script>

<template>
  <div
    class="convui-block convui-gblock convui-gblock-data-table"
    :data-block-id="block?.id"
    data-block-type="custom"
    data-custom-name="data-table"
  >
    <template v-if="payload">
      <h3 v-if="payload.title" class="convui-gblock-data-table__title">{{ payload.title }}</h3>

      <div v-if="showToolbar || payload.resultSummary" class="convui-gblock-data-table__toolbar">
        <div v-if="showToolbar" class="convui-gblock-data-table__toolbar-actions">
          <template v-if="payload.filters?.length">
            <Button
              v-for="item in payload.filters"
              :key="item.id"
              type="button"
              variant="secondary"
              size="md"
              @click="onFilterClick(item.id)"
            >
              {{ item.label }}
            </Button>
          </template>
          <template v-else>
            <Button type="button" variant="secondary" size="md" @click="emit('filter')">
              {{ payload.filterLabel ?? 'Filter' }}
            </Button>
            <Button type="button" variant="secondary" size="md" @click="emit('sort')">
              {{ payload.sortLabel ?? 'Sort' }}
            </Button>
          </template>
        </div>
        <p v-if="payload.resultSummary" class="convui-gblock-data-table__summary">
          {{ payload.resultSummary }}
        </p>
      </div>

      <div
        v-if="showToolbar || payload.resultSummary"
        class="convui-gblock-data-table__divider"
        aria-hidden="true"
      />

      <div class="convui-gblock-data-table__wrap">
        <table class="convui-gblock-data-table__table">
          <caption v-if="payload.caption">
            {{
              payload.caption
            }}
          </caption>
          <thead>
            <tr>
              <th v-for="(col, index) in payload.columns" :key="index" scope="col">
                {{ col }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, rowIndex) in payload.rows" :key="rowIndex">
              <td
                v-for="(cell, cellIndex) in row"
                :key="cellIndex"
                :data-col="cellIndex"
                :data-status="statusToken(cell)"
                :class="
                  statusToken(cell)
                    ? `convui-gblock-data-table__status convui-gblock-data-table__status--${statusToken(cell)}`
                    : undefined
                "
              >
                {{ cellText(cell) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="payload.pageLabel || payload.hasNext" class="convui-gblock-data-table__pagination">
        <span v-if="payload.pageLabel" class="convui-gblock-data-table__page-label">{{
          payload.pageLabel
        }}</span>
        <Button
          v-if="payload.hasNext"
          type="button"
          variant="secondary"
          size="md"
          icon-end="chevron-right"
          @click="emit('next')"
        >
          {{ payload.nextLabel ?? 'Next' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback" role="status">Unable to display table.</p>
  </div>
</template>
