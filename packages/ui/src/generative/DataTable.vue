<script setup lang="ts">
import type { CustomBlock } from '@convui/protocol'
import { computed } from 'vue'

import TableGrid from '../blocks/TableGrid.vue'
import Button from '../components/Button.vue'
import type { GenerativeIntent } from './interactions'
import { parseGenerativePayload } from './parse'
import type { DataTablePayload } from './schemas'

const props = defineProps<{
  block?: CustomBlock
  data?: DataTablePayload
}>()

const emit = defineEmits<{
  filter: [id?: string]
  sort: [id?: string]
  next: []
  interaction: [intent: GenerativeIntent<'data-table'>]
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

type TableControl = { id?: string; label: string }

/** Only controls the payload declares; the kind never depends on the id text. */
function controls(list: TableControl[] | undefined, label: string | undefined): TableControl[] {
  if (list?.length) return list
  return label ? [{ label }] : []
}

const filters = computed(() => controls(payload.value?.filters, payload.value?.filterLabel))
const sorts = computed(() => controls(payload.value?.sorts, payload.value?.sortLabel))
const showToolbar = computed(() => filters.value.length + sorts.value.length > 0)

function onFilter(filterId: string | undefined) {
  emit('filter', filterId)
  emit('interaction', { intent: 'filter', payload: filterId === undefined ? {} : { filterId } })
}

function onSort(sortId: string | undefined) {
  emit('sort', sortId)
  emit('interaction', { intent: 'sort', payload: sortId === undefined ? {} : { sortId } })
}

function onNext() {
  emit('next')
  emit('interaction', { intent: 'next' })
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
          <Button
            v-for="item in filters"
            :key="`filter:${item.id ?? ''}`"
            type="button"
            variant="secondary"
            size="md"
            data-table-control="filter"
            @click="onFilter(item.id)"
          >
            {{ item.label }}
          </Button>
          <Button
            v-for="item in sorts"
            :key="`sort:${item.id ?? ''}`"
            type="button"
            variant="secondary"
            size="md"
            data-table-control="sort"
            @click="onSort(item.id)"
          >
            {{ item.label }}
          </Button>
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

      <div
        class="convui-gblock-data-table__wrap convui-scroll-region"
        role="region"
        :aria-label="payload.caption ?? payload.title ?? 'Table'"
        tabindex="0"
      >
        <TableGrid
          class="convui-gblock-data-table__table"
          :columns="payload.columns"
          :rows="payload.rows"
          :caption="payload.caption"
          :status-tokens="payload.statusTokens"
        />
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
          data-table-control="next"
          @click="onNext"
        >
          {{ payload.nextLabel ?? 'Next' }}
        </Button>
      </div>
    </template>
    <p v-else class="convui-gblock__fallback">Unable to display table.</p>
  </div>
</template>
